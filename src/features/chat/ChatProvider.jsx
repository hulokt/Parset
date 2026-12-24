// In-app messaging: data, realtime via Ably, and which conversation, details or dialog is showing.
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { routes } from '../../app/routes';
import { useAuth } from '../../contexts/AuthContext';
import {
  getAblyClient,
  publishTyping,
  refreshAblyAuth,
  resetAblyClient,
  subscribeConversation,
  subscribeNotifications,
  clearTypingState,
} from '../../lib/chat/chatAbly';
import {
  chatApi,
  chatArchiveGroup,
  chatBlockUser,
  chatCreateGroup,
  chatDeleteDirectChat,
  chatDemoteMember,
  chatEditMessage,
  chatDeleteMessage,
  chatFetchBootstrap,
  chatFetchContactsForGroupInvite,
  chatFetchConversation,
  chatFetchMessagesDelta,
  chatInviteToGroup,
  chatLeaveGroup,
  chatMarkRead,
  chatMarkMessageDelivered,
  chatPromoteMember,
  chatRemoveMember,
  chatRespondDirectRequest,
  chatRespondGroupInvite,
  chatRequestContact,
  chatCancelContact,
  chatMuteConversation,
  chatSendMessage,
  chatUnblockUser,
  chatUpdateGroup,
} from '../../lib/chat/chatApi';
import {
  applyMemberAddedToDetail,
  addDirectConversation,
  filterPendingRequests,
  patchConversationMemberCount,
  patchInboxLastMessage,
  upsertContact,
  applyDeliveryReceipts,
} from '../../lib/chat/chatRealtime';
import { upsertMessage } from '../../lib/chat/messageUtils';
import { profileLabel } from '../../lib/chat/chatProfile';
import { uploadPreparedAttachments } from '../../lib/chat/chatAttachments';
import { uploadGroupAvatar } from '../../lib/profileAvatarStorage';
import {
  buildCacheEntry,
  canSkipNetworkOnReopen,
  CONV_STALE_MS,
  MARK_READ_MIN_MS,
  needsMarkRead,
  patchCacheMessages,
  shouldFetchDelta,
} from '../../lib/chat/convCacheUtils';
import { Button } from '../../components/ui/controls';
import ReportDialog from '../../components/account/ReportDialog';
import { Dialog } from '../../components/ui/overlays';
import ChatPanel from './ChatPanel';
import ChatHome from './ChatHome';
import ChatInbox from './ChatInbox';
import ChatRequests from './ChatRequests';
import ChatPeople, { BlockedPeople } from './ChatPeople';
import ChatCreateGroupForm from './ChatCreateGroupForm';
import ChatConversation from './ChatConversation';
import ChatGroupSettings from './ChatGroupSettings';
import ChatProfileDrawer from './ChatProfileDrawer';
import './chat.css';

function deriveContactsFromConversations(conversations, profiles, userId) {
  return conversations
    .filter((c) => c.type === 'direct')
    .map((c) => {
      const peerId = c.members?.find((m) => m.user_id !== userId)?.user_id;
      if (!peerId) return null;
      const p = profiles[peerId];
      return {
        user_id: peerId,
        conversation_id: c.id,
        label: p?.label || profileLabel(p),
        handle: p?.handle ?? null,
        display_name: p?.display_name ?? null,
        avatar_url: p?.avatar_url ?? null,
      };
    })
    .filter(Boolean);
}

function overlayBlockStatus(detail, blockedIds, userId) {
  if (!detail || detail.conversation?.type === 'group') return detail;
  const peerId = detail.peer_id
    ?? detail.members?.find((m) => m.user_id !== userId && m.status === 'active')?.user_id;
  if (peerId && blockedIds.has(peerId)) {
    return { ...detail, block_status: 'you_blocked', peer_id: peerId };
  }
  return detail;
}

function cacheToDetail(cache) {
  if (!cache) return null;
  const {
    messages: _m,
    lastFetchedAt: _lf,
    lastDeltaCheckedAt: _ld,
    latestMessageCreatedAt: _lm,
    myLastReadAt: _lr,
    needsDelta: _nd,
    ...detail
  } = cache;
  return detail;
}

// A refetch must not drop messages that are still sending or that failed.
const keepUnsent = (fresh, before) => [...fresh, ...(before ?? []).filter((m) => m.status && !fresh.some((n) => n.client_id && n.client_id === m.client_id))];

const STALE_MS = 45_000;
const ChatContext = createContext(null);

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within ChatProvider');
  return ctx;
}

export default function ChatProvider({ children }) {
  const { user, session } = useAuth();
  const location = useLocation();
  // Hide chat on quiz routes so the panel does not cover question UI.
  const hideChat = /^\/quiz(\/|$)/.test(location.pathname);

  const navigate = useNavigate();
  // Messages is a page first. The floating panel only exists after "Minimise".
  const expanded = location.pathname === routes.messages;
  const [minimised, setMinimised] = useState(false);
  const open = expanded || minimised;
  const returnPathRef = useRef(null);
  const currentPath = location.pathname + location.search;
  const [view, setView] = useState('inbox'); // inbox | requests
  const [dialog, setDialog] = useState(null); // new | group | invite | blocked
  const [addTarget, setAddTarget] = useState('');
  const [reporting, setReporting] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [details, setDetails] = useState(null); // { userId } for a person, {} for this conversation
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [directRequests, setDirectRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]); // only what was typed; never whether it arrived
  const [groupInvites, setGroupInvites] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [activeDetail, setActiveDetail] = useState(null);
  const [messages, setMessages] = useState([]);
  const [typingUserIds, setTypingUserIds] = useState([]);
  const [onlineCount, setOnlineCount] = useState(0);
  const [peerOnline, setPeerOnline] = useState(false);
  const [peerLastReadAt, setPeerLastReadAt] = useState(null);
  const [deliveredAtByMessageId, setDeliveredAtByMessageId] = useState({});
  const [loading, setLoading] = useState(false);
  const [convLoading, setConvLoading] = useState(false);
  const [convError, setConvError] = useState(null);
  const [readUpTo, setReadUpTo] = useState(null); // where "New messages" starts in the open thread
  const [apiBusy, setApiBusy] = useState(false);
  const [chatSettings, setChatSettings] = useState(null);
  const [blockedList, setBlockedList] = useState([]);
  const [toast, setToast] = useState(null);

  const ablyRef = useRef(null);
  const unsubConvRef = useRef(null);
  const bootstrapAtRef = useRef(0);
  const convCacheRef = useRef(new Map());
  const convNeedsDeltaRef = useRef(new Map());
  const subscribedConvIdRef = useRef(null);
  const markReadTimersRef = useRef(new Map());
  const outboxRef = useRef(new Map());
  const sendQueueRef = useRef(new Map());
  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const lastMarkReadApiAtRef = useRef(new Map());
  const deliveredPendingRef = useRef(new Set());
  const notificationHandlersRef = useRef({});
  const activeConvIdRef = useRef(null);
  const chatSettingsRef = useRef(null);
  const typingExpiryRef = useRef(new Map());

  activeConvIdRef.current = activeConversationId;
  chatSettingsRef.current = chatSettings;

  const mergeProfiles = useCallback((incoming) => {
    if (!incoming) return;
    setProfiles((prev) => ({ ...prev, ...incoming }));
  }, []);

  const applyBootstrap = useCallback((data) => {
    setConversations(data.conversations ?? []);
    setContacts(data.contacts ?? deriveContactsFromConversations(data.conversations ?? [], data.profiles ?? {}, user?.id));
    setDirectRequests((data.direct_requests ?? []).filter((r) => r.status === 'pending' && r.recipient_id === user?.id));
    setSentRequests(data.sent_requests ?? []);
    setGroupInvites((data.group_invites ?? []).filter((i) => i.status === 'pending'));
    setChatSettings(data.settings ?? null);
    setBlockedList(data.blocked ?? []);
    mergeProfiles(data.profiles);
    bootstrapAtRef.current = Date.now();
  }, [mergeProfiles, user?.id]);

  const loadBootstrap = useCallback(async (force = false) => {
    if (!user?.id) return;
    if (!force && Date.now() - bootstrapAtRef.current < STALE_MS) return;
    setLoading(true);
    try {
      const data = await chatFetchBootstrap();
      applyBootstrap(data);
    } finally {
      setLoading(false);
    }
  }, [user?.id, applyBootstrap]);

  const refreshRequests = useCallback(async () => {
    if (!user?.id) return;
    const data = await chatApi('fetchRequests');
    setDirectRequests((data.direct_requests ?? []).filter((r) => r.status === 'pending' && r.recipient_id === user.id));
    setSentRequests(data.sent_requests ?? []);
    setGroupInvites((data.group_invites ?? []).filter((i) => i.status === 'pending'));
    mergeProfiles(data.profiles);
  }, [user?.id, mergeProfiles]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const blockedIds = useMemo(
    () => new Set(blockedList.map((b) => b.blocked_id)),
    [blockedList],
  );

  const effectiveBlockStatus = useMemo(() => {
    if (!activeDetail || activeDetail.conversation?.type === 'group') return 'none';
    const peerId = activeDetail.peer_id;
    if (peerId && blockedIds.has(peerId)) return 'you_blocked';
    return activeDetail.block_status ?? 'none';
  }, [activeDetail, blockedIds]);

  const displayContacts = useMemo(() => {
    if (contacts.length) return contacts;
    return deriveContactsFromConversations(conversations, profiles, user?.id);
  }, [contacts, conversations, profiles, user?.id]);

  const handleTypingStart = useCallback((userId) => {
    if (!userId || userId === user?.id) return;
    if (effectiveBlockStatus !== 'none') return;
    setTypingUserIds((prev) => [...new Set([...prev, userId])]);
    const timers = typingExpiryRef.current;
    if (timers.has(userId)) clearTimeout(timers.get(userId));
    timers.set(
      userId,
      setTimeout(() => {
        setTypingUserIds((prev) => prev.filter((id) => id !== userId));
        timers.delete(userId);
      }, 5000),
    );
  }, [user?.id, effectiveBlockStatus]);

  const handleTypingStop = useCallback((userId) => {
    if (!userId) return;
    const timers = typingExpiryRef.current;
    if (timers.has(userId)) {
      clearTimeout(timers.get(userId));
      timers.delete(userId);
    }
    setTypingUserIds((prev) => prev.filter((id) => id !== userId));
  }, []);

  const applyMemberAdded = useCallback((data) => {
    if (!data?.conversation_id) return;
    setConversations((prev) =>
      patchConversationMemberCount(prev, data.conversation_id, data.member_count),
    );
    setActiveDetail((prev) => applyMemberAddedToDetail(prev, data));
    if (data.new_member_id) {
      mergeProfiles({
        [data.new_member_id]: {
          label: data.new_member_name,
          handle: data.new_member_handle,
        },
      });
    }
    if (data.accepted_invite_id) {
      setGroupInvites((prev) => prev.filter((i) => i.id !== data.accepted_invite_id));
    }
    convCacheRef.current.delete(data.conversation_id);
  }, [mergeProfiles]);

  const scheduleMarkReadIfNeeded = useCallback((conversationId, msgs, myLastReadAt) => {
    if (!conversationId || !needsMarkRead(msgs, user?.id, myLastReadAt)) return;
    setConversations((prev) => prev.map((c) => (c.id === conversationId && c.unread_count ? { ...c, unread_count: 0 } : c)));
    const wait = MARK_READ_MIN_MS - (Date.now() - (lastMarkReadApiAtRef.current.get(conversationId) ?? 0));
    const timers = markReadTimersRef.current;
    clearTimeout(timers.get(conversationId));
    timers.set(conversationId, setTimeout(async () => {
      lastMarkReadApiAtRef.current.set(conversationId, Date.now());
      try {
        const res = await chatMarkRead(conversationId);
        const now = res.last_read_at ?? new Date().toISOString();
        const cache = convCacheRef.current.get(conversationId);
        if (cache) {
          convCacheRef.current.set(conversationId, { ...cache, myLastReadAt: now });
        }
        setConversations((prev) =>
          prev.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c)),
        );
      } catch {
        /* ignore */
      }
    }, Math.max(600, wait)));
  }, [user?.id]);

  const saveConvCache = useCallback((conversationId, detail, msgs, overrides = {}) => {
    const entry = buildCacheEntry(detail, msgs, {
      myLastReadAt: detail?.my_membership?.last_read_at ?? overrides.myLastReadAt,
      ...overrides,
    });
    convCacheRef.current.set(conversationId, entry);
    return entry;
  }, []);

  const runDeltaFetch = useCallback(async (conversationId, cache) => {
    const latest = cache?.messages?.findLast((m) => !m.status);
    const after = latest?.created_at;
    if (!after) return null;

    const delta = await chatFetchMessagesDelta(conversationId, after);
    const checkedAt = Date.now();
    let nextCache = {
      ...cache,
      lastDeltaCheckedAt: checkedAt,
      needsDelta: false,
    };
    convNeedsDeltaRef.current.delete(conversationId);

    const hasNewMessages = (delta.messages ?? []).length > 0;
    const readChanged = delta.peer_last_read_at
      && delta.peer_last_read_at !== cache.peer_last_read_at;
    const hasReceipts = (delta.delivery_receipts ?? []).length > 0;

    if (!hasNewMessages && !readChanged && !hasReceipts) {
      convCacheRef.current.set(conversationId, nextCache);
      return null;
    }

    let nextMessages = cache.messages ?? [];
    if (hasNewMessages) {
      for (const m of delta.messages) nextMessages = upsertMessage(nextMessages, m);
    }
    nextCache = patchCacheMessages(nextCache, nextMessages, {
      lastDeltaCheckedAt: checkedAt,
      needsDelta: false,
      peer_last_read_at: delta.peer_last_read_at ?? cache.peer_last_read_at,
    });
    convCacheRef.current.set(conversationId, nextCache);

    return { messages: nextMessages, delta, nextCache };
  }, []);

  const markMessageDeliveredOnce = useCallback((conversationId, messageId) => {
    if (!conversationId || !messageId) return;
    const key = `${conversationId}:${messageId}`;
    if (deliveredPendingRef.current.has(key)) return;
    deliveredPendingRef.current.add(key);
    chatMarkMessageDelivered(conversationId, messageId).catch(() => {
      deliveredPendingRef.current.delete(key);
    });
  }, []);

  const applyDirectRequestRealtime = useCallback((data) => {
    if (!data?.request_id) return;
    setDirectRequests((prev) => filterPendingRequests(prev, data.request_id));
    if (data.conversation) {
      setConversations((prev) => addDirectConversation(prev, data.conversation));
    }
    if (data.profiles) mergeProfiles(data.profiles);
    const contact = user?.id === data.sender_id
      ? data.contact_for_sender
      : data.contact_for_recipient;
    if (contact) setContacts((prev) => upsertContact(prev, contact));
  }, [mergeProfiles, user?.id]);

  const removeRequestLocally = useCallback((requestId) => {
    setDirectRequests((prev) => filterPendingRequests(prev, requestId));
  }, []);

  const removeGroupInviteLocally = useCallback((inviteId) => {
    setGroupInvites((prev) => prev.filter((i) => i.id !== inviteId));
  }, []);

  const removeConversationFromList = useCallback((conversationId) => {
    setConversations((prev) => prev.filter((c) => c.id !== conversationId));
    setContacts((prev) => prev.filter((c) => c.conversation_id !== conversationId));
    convCacheRef.current.delete(conversationId);
  }, []);

  const writeMessages = useCallback((conversationId, change) => {
    const cache = convCacheRef.current.get(conversationId);
    if (cache?.messages) convCacheRef.current.set(conversationId, patchCacheMessages(cache, change(cache.messages)));
    if (activeConvIdRef.current === conversationId) setMessages(change);
  }, []);

  const subscribeActiveConversation = useCallback(
    async (conversationId, detail, blockStatus) => {
      if (!ablyRef.current || !user?.id) return;
      if (subscribedConvIdRef.current === conversationId) return;

      subscribedConvIdRef.current = conversationId;
      const unsubscribe = unsubConvRef.current;
      unsubConvRef.current = null;
      // Leaving can hang while realtime is disconnected; never hold up the next conversation for it.
      if (unsubscribe) await Promise.race([Promise.resolve(unsubscribe()).catch(() => {}), new Promise((done) => { setTimeout(done, 1500); })]);
      if (subscribedConvIdRef.current !== conversationId) return;
      setTypingUserIds([]);
      setPeerOnline(false);

      const isGroup = detail.conversation?.type === 'group';
      const peerId = detail.peer_id;
      const messagingOpen = blockStatus === 'none';
      const myShowOnline = chatSettingsRef.current?.show_online_status !== false;
      const peerShowOnline = detail.peer_show_online !== false;

      unsubConvRef.current = subscribeConversation(
        ablyRef.current,
        conversationId,
        user.id,
        {
          onMessage: (payload) => {
            const msg = payload?.message ?? payload;
            if (!msg?.id && !msg?.client_id) return;
            if (msg.sender_id === user.id) {
              writeMessages(conversationId, (list) => upsertMessage(list, { ...msg, status: undefined }));
              return;
            }
            setMessages((prev) => {
              const next = upsertMessage(prev, msg);
              const cache = convCacheRef.current.get(conversationId);
              if (cache) {
                convCacheRef.current.set(
                  conversationId,
                  patchCacheMessages(cache, next, { needsDelta: false }),
                );
              }
              return next;
            });
            markMessageDeliveredOnce(conversationId, msg.id);
            const cache = convCacheRef.current.get(conversationId);
            scheduleMarkReadIfNeeded(
              conversationId,
              upsertMessage(cache?.messages ?? [], msg),
              cache?.myLastReadAt,
            );
            setConversations((prev) =>
              patchInboxLastMessage(prev, conversationId, msg, conversationId),
            );
          },
          onMessageEdited: (payload) => {
            const msg = payload?.message;
            if (!msg?.id) return;
            setMessages((prev) => {
              const next = upsertMessage(prev, msg);
              const cache = convCacheRef.current.get(conversationId);
              if (cache) convCacheRef.current.set(conversationId, patchCacheMessages(cache, next));
              return next;
            });
          },
          onMessageDeleted: (payload) => {
            const msg = payload?.message;
            if (!msg?.id) return;
            setMessages((prev) => {
              const next = upsertMessage(prev, msg);
              const cache = convCacheRef.current.get(conversationId);
              if (cache) convCacheRef.current.set(conversationId, patchCacheMessages(cache, next));
              return next;
            });
          },
          onMemberAdded: (payload) => applyMemberAdded(payload),
          onTypingStart: (d) => handleTypingStart(d?.user_id),
          onTypingStop: (d) => handleTypingStop(d?.user_id),
          onReadUpdated: (data) => {
            if (!data?.user_id || data.user_id === user.id) return;
            if (data.last_read_at) {
              setPeerLastReadAt(data.last_read_at);
              const cache = convCacheRef.current.get(conversationId);
              if (cache) {
                convCacheRef.current.set(conversationId, {
                  ...cache,
                  peer_last_read_at: data.last_read_at,
                });
              }
            }
          },
          onMessageDelivered: (data) => {
            if (!data?.message_id || !data?.delivered_at) return;
            setDeliveredAtByMessageId((prev) => ({
              ...prev,
              [data.message_id]: data.delivered_at,
            }));
          },
          onPeerOnline: (online) => {
            if (!isGroup) setPeerOnline(online);
          },
          onOnlineCount: (n) => {
            if (isGroup) setOnlineCount(n);
          },
        },
        {
          peerId: isGroup ? null : peerId,
          myShowOnline,
          peerShowOnline,
          enterPresence: messagingOpen,
          subscribeTyping: messagingOpen,
        },
      );
    },
    [user?.id, scheduleMarkReadIfNeeded, applyMemberAdded, handleTypingStart, handleTypingStop, markMessageDeliveredOnce, writeMessages],
  );

  notificationHandlersRef.current = {
    markMessageDeliveredOnce,
    scheduleMarkReadIfNeeded,
    applyMemberAdded,
    applyDirectRequestRealtime,
    refreshRequests,
    loadBootstrap,
    // The realtime client can be ready after the thread is already on screen.
    resubscribe: () => {
      const id = activeConvIdRef.current;
      const cache = id && convCacheRef.current.get(id);
      if (!cache?.conversation) return;
      subscribeActiveConversation(id, cache, cache.block_status ?? 'none');
      runDeltaFetch(id, cache).then((result) => {
        if (result && activeConvIdRef.current === id) setMessages(result.messages);
      }).catch(() => {});
    },
  };

  useEffect(() => {
    if (!user?.id || !session || !open) {
      resetAblyClient();
      ablyRef.current = null;
      return undefined;
    }
    let unsubNotifications = () => {};
    let cancelled = false;
    (async () => {
      try {
        const client = await getAblyClient(user.id);
        if (cancelled) return;
        ablyRef.current = client;
        if (!client) return;
        unsubNotifications = subscribeNotifications(client, user.id, {
          onNotification: (eventName, data) => {
            const h = notificationHandlersRef.current;
            if (eventName === 'new-message') {
              const msg = data?.message ?? data;
              if (!msg) return;
              const convId = msg.conversation_id ?? data.conversation_id;
              const cache = convCacheRef.current.get(convId);
              if (msg.id && convId) {
                if (cache) {
                  const next = upsertMessage(cache.messages ?? [], msg);
                  convCacheRef.current.set(
                    convId,
                    patchCacheMessages(cache, next, { needsDelta: false }),
                  );
                } else {
                  convNeedsDeltaRef.current.set(convId, true);
                }
              } else if (convId) {
                convNeedsDeltaRef.current.set(convId, true);
              }
              if (!conversationsRef.current.some((c) => c.id === convId)) h.loadBootstrap?.(true).catch(() => {});
              if (msg.sender_id === user.id) {
                // Sent from another tab or device.
                if (convId === activeConvIdRef.current) setMessages((prev) => upsertMessage(prev, { ...msg, status: undefined }));
              } else {
                if (convId === activeConvIdRef.current) {
                  setMessages((prev) => upsertMessage(prev, msg));
                  h.markMessageDeliveredOnce?.(convId, msg.id);
                  const updatedCache = convCacheRef.current.get(convId);
                  h.scheduleMarkReadIfNeeded?.(
                    convId,
                    updatedCache?.messages ?? [],
                    updatedCache?.myLastReadAt,
                  );
                }
                setConversations((prev) =>
                  patchInboxLastMessage(prev, convId, msg, activeConvIdRef.current),
                );
              }
              return;
            }
            if (eventName === 'message-edited' || eventName === 'message-deleted') {
              if (data?.message?.id) h.applyChange?.(data.message);
              return;
            }
            if (eventName === 'removed-from-group') {
              h.leaveList?.(data.conversation_id);
              return;
            }
            if (eventName === 'member-added') {
              h.applyMemberAdded?.(data);
              return;
            }
            if (eventName === 'direct-request-accepted') {
              h.applyDirectRequestRealtime?.(data);
              h.refreshRequests?.().catch(() => {});
              refreshAblyAuth().catch(() => {});
              return;
            }
            if (eventName === 'direct-request-canceled') {
              h.applyDirectRequestRealtime?.(data);
              return;
            }
            if (eventName === 'request-created') {
              // The event carries no sender name, so read the requests again.
              h.refreshRequests?.().catch(() => {});
              return;
            }
            if (eventName.startsWith('group-invite')) {
              h.refreshRequests?.().catch(() => {});
            }
          },
        });
        notificationHandlersRef.current.resubscribe();
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
      subscribedConvIdRef.current = null;
      unsubConvRef.current = null;
      unsubNotifications();
    };
  }, [user?.id, session, open]);

  useEffect(() => {
    if (!user?.id || !session || hideChat) return undefined;
    const load = () => loadBootstrap().catch(() => setToast({ type: 'error', text: 'Messages could not load. Reload the page to try again.' }));
    if (open) { load(); return undefined; }
    // One read shortly after sign-in, so the sidebar can show unread messages anywhere in the app.
    if (bootstrapAtRef.current) return undefined;
    const timer = setTimeout(() => loadBootstrap().catch(() => {}), 1500);
    return () => clearTimeout(timer);
  }, [user?.id, session, open, hideChat, loadBootstrap]);

  const openConversation = useCallback(
    async (conversationId) => {
      if (!user?.id || !session) return;
      const listed = conversationsRef.current.find((c) => c.id === conversationId);
      activeConvIdRef.current = conversationId;
      setActiveConversationId(conversationId);
      setDialog(null);
      setConvError(null);
      setDetails((prev) => (prev && window.matchMedia?.('(min-width: 1180px)').matches ? {} : null));
      if (subscribedConvIdRef.current !== conversationId) setTypingUserIds([]);

      let cache = convCacheRef.current.get(conversationId);
      if (convNeedsDeltaRef.current.get(conversationId)) {
        cache = cache
          ? { ...cache, needsDelta: true }
          : { needsDelta: true, messages: [], lastFetchedAt: 0, lastDeltaCheckedAt: 0 };
        convCacheRef.current.set(conversationId, cache);
      }

      const hasCache = cache?.lastFetchedAt && Array.isArray(cache.messages);

      if (hasCache) {
        const detail = overlayBlockStatus(cacheToDetail(cache), blockedIds, user.id);
        setActiveDetail(detail);
        setMessages(cache.messages);
        setReadUpTo(cache.myLastReadAt ?? null);
        setPeerLastReadAt(detail.peer_last_read_at ?? cache.peer_last_read_at ?? null);
        if (detail.delivery_receipts && detail.peer_id) {
          setDeliveredAtByMessageId(applyDeliveryReceipts(detail.delivery_receipts, detail.peer_id));
        }
        setConvLoading(false);
        mergeProfiles(detail.profiles);
        if (ablyRef.current) {
          subscribeActiveConversation(conversationId, detail, detail.block_status ?? 'none');
        }
      } else {
        setConvLoading(true);
        setMessages([]);
        setReadUpTo(null);
        setActiveDetail(listed ? {
          conversation: listed,
          members: listed.members ?? [],
          my_membership: listed.membership,
          peer_id: listed.type === 'group' ? null : listed.members?.find((m) => m.user_id !== user.id)?.user_id,
        } : null);
        setPeerOnline(false);
        setPeerLastReadAt(null);
        setOnlineCount(0);
        setDeliveredAtByMessageId({});
      }

      try {
        if (hasCache && canSkipNetworkOnReopen(cache)) {
          scheduleMarkReadIfNeeded(conversationId, cache.messages, cache.myLastReadAt);
          return;
        }

        if (hasCache && shouldFetchDelta(cache) && cache.messages.length > 0) {
          const deltaResult = await runDeltaFetch(conversationId, cache);
          cache = convCacheRef.current.get(conversationId) ?? cache;
          if (deltaResult && activeConvIdRef.current === conversationId) {
            setMessages(deltaResult.messages);
            if (deltaResult.delta.peer_last_read_at) {
              setPeerLastReadAt(deltaResult.delta.peer_last_read_at);
            }
            if (deltaResult.delta.delivery_receipts && cache.peer_id) {
              setDeliveredAtByMessageId((prev) => ({
                ...prev,
                ...applyDeliveryReceipts(deltaResult.delta.delivery_receipts, cache.peer_id),
              }));
            }
          }
          if (cache.lastFetchedAt && Date.now() - cache.lastFetchedAt < CONV_STALE_MS) {
            scheduleMarkReadIfNeeded(conversationId, cache.messages, cache.myLastReadAt);
            return;
          }
        }

        const detailRaw = await chatFetchConversation(conversationId);
        const detail = overlayBlockStatus(detailRaw, blockedIds, user.id);
        const nextMessages = keepUnsent(detail.messages ?? [], convCacheRef.current.get(conversationId)?.messages);
        saveConvCache(conversationId, detail, nextMessages, {
          lastFetchedAt: Date.now(),
          lastDeltaCheckedAt: Date.now(),
          needsDelta: false,
        });
        convNeedsDeltaRef.current.delete(conversationId);

        if (activeConvIdRef.current === conversationId) {
          setActiveDetail(detail);
          setMessages(nextMessages);
          if (!hasCache) setReadUpTo(detail.my_membership?.last_read_at ?? null);
          setPeerLastReadAt(detail.peer_last_read_at ?? null);
          if (detail.delivery_receipts && detail.peer_id) {
            setDeliveredAtByMessageId(applyDeliveryReceipts(detail.delivery_receipts, detail.peer_id));
          }
          mergeProfiles(detail.profiles);
          scheduleMarkReadIfNeeded(conversationId, nextMessages, detail.my_membership?.last_read_at);
          if (ablyRef.current) {
            subscribeActiveConversation(conversationId, detail, detail.block_status ?? 'none').catch(() => {});
          }
        }
      } catch (error) {
        if (activeConvIdRef.current === conversationId && !hasCache) setConvError(error.message || 'This conversation could not load.');
      } finally {
        if (activeConvIdRef.current === conversationId) setConvLoading(false);
      }
    },
    [
      user?.id,
      session,
      mergeProfiles,
      scheduleMarkReadIfNeeded,
      blockedIds,
      subscribeActiveConversation,
      saveConvCache,
      runDeltaFetch,
    ],
  );

  const backToMain = useCallback(() => {
    const leaving = activeConvIdRef.current;
    activeConvIdRef.current = null;
    setActiveConversationId(null);
    setActiveDetail(null);
    setMessages([]);
    setPeerOnline(false);
    setPeerLastReadAt(null);
    setDeliveredAtByMessageId({});
    setTypingUserIds([]);
    setDetails(null);
    setConvError(null);
    subscribedConvIdRef.current = null;
    if (unsubConvRef.current) {
      unsubConvRef.current();
      unsubConvRef.current = null;
    }
    if (leaving) clearTypingState(leaving);
  }, []);

  useEffect(() => {
    if (hideChat || expanded) setMinimised(false);
    if (!hideChat && !expanded) returnPathRef.current = currentPath;
  }, [hideChat, expanded, currentPath]);

  const unreadTotal = useMemo(() => {
    const chatUnread = conversations.reduce((s, c) => s + (c.membership?.muted ? 0 : c.unread_count ?? 0), 0);
    const reqUnread =
      directRequests.filter((r) => r.recipient_id === user?.id && r.status === 'pending').length +
      groupInvites.filter((i) => i.invited_user_id === user?.id && i.status === 'pending').length;
    return chatUnread + reqUnread;
  }, [conversations, directRequests, groupInvites, user?.id]);

  const typingNames = typingUserIds.map((id) => {
    const p = profiles[id];
    return p?.label || 'Someone';
  });

  const activeConv = activeDetail?.conversation;
  const isGroup = activeConv?.type === 'group';
  const showOnlineStatus = chatSettings?.show_online_status !== false;

  /** Runs a request, reports failure in a toast, and says whether it worked. */
  const act = async (fn, done) => {
    setApiBusy(true);
    try {
      await fn();
      if (done) setToast({ type: 'success', text: done });
      return true;
    } catch (error) {
      setToast({ type: 'error', text: error.message || 'That did not work. Try again.' });
      return false;
    } finally {
      setApiBusy(false);
    }
  };

  const changeBlock = async (userId, blocked) => {
    if (blocked) {
      await chatBlockUser(userId);
      setBlockedList((prev) => [...prev.filter((b) => b.blocked_id !== userId), { blocked_id: userId }]);
      setDirectRequests((prev) => prev.filter((r) => r.sender_id !== userId && r.recipient_id !== userId));
    } else {
      await chatUnblockUser(userId);
      setBlockedList((prev) => prev.filter((b) => b.blocked_id !== userId));
    }
    for (const [id, entry] of convCacheRef.current) if (entry.peer_id === userId) convCacheRef.current.delete(id);
    if (activeDetail?.peer_id !== userId) return;
    const status = blocked ? 'you_blocked' : 'none';
    const next = { ...activeDetail, block_status: status };
    setActiveDetail(next);
    if (blocked) {
      publishTyping(ablyRef.current, activeConversationId, user.id, 'stop');
      clearTypingState(activeConversationId);
    }
    subscribedConvIdRef.current = null;
    subscribeActiveConversation(activeConversationId, next, status)?.catch(() => {});
  };

  const askBlock = (userId) => {
    const name = profileLabel(profiles[userId]);
    setConfirm({
      title: `Block ${name}?`, action: 'Block',
      text: 'They can no longer message you or send you a request. They are not told. You can unblock them any time.',
      run: () => act(() => changeBlock(userId, true), `${name} is blocked.`),
    });
  };
  const unblock = (userId) => act(() => changeBlock(userId, false), `${profileLabel(profiles[userId])} is unblocked.`);

  const leaveList = (conversationId) => {
    if (activeConvIdRef.current === conversationId) backToMain();
    removeConversationFromList(conversationId);
  };
  const askDelete = (conversation) => setConfirm({
    title: 'Remove this connection?', action: 'Remove',
    text: 'The chat leaves your inbox, and neither of you can message or invite the other. Connecting again takes a new request.',
    run: () => act(async () => { await chatDeleteDirectChat(conversation.id); leaveList(conversation.id); }, 'Connection removed.'),
  });
  const askLeave = (conversation) => setConfirm({
    title: `Leave ${conversation.name || 'this group'}?`, action: 'Leave group',
    text: 'You stop getting its messages. Someone in the group has to invite you back.',
    run: () => act(async () => { await chatLeaveGroup(conversation.id); leaveList(conversation.id); }, 'You left the group.'),
  });
  const askArchive = (conversation) => setConfirm({
    title: `Archive ${conversation.name || 'this group'}?`, action: 'Archive group',
    text: 'The group closes for every member.',
    run: () => act(async () => { await chatArchiveGroup(conversation.id); leaveList(conversation.id); }, 'Group archived.'),
  });

  const deliver = async (clientId) => {
    const item = outboxRef.current.get(clientId);
    if (!item) return;
    const { conversationId, body, files } = item;
    try {
      item.uploaded ??= files.length ? await uploadPreparedAttachments(conversationId, files) : [];
      const { message } = await chatSendMessage(conversationId, body, clientId, item.uploaded);
      outboxRef.current.delete(clientId);
      const sent = {
        ...message, client_id: clientId, status: undefined,
        attachments: (message.attachments ?? item.uploaded).map((a, i) => ({ ...a, preview_url: files[i]?.previewUrl })),
      };
      writeMessages(conversationId, (list) => upsertMessage(list, sent).filter((m) => m.client_id !== clientId || m.id === sent.id));
      setConversations((prev) => patchInboxLastMessage(prev, conversationId, message, conversationId));
    } catch (error) {
      writeMessages(conversationId, (list) => list.map((m) => (m.client_id === clientId && m.status ? { ...m, status: 'failed', problem: error.message } : m)));
    }
  };
  // One at a time per conversation, so quick messages arrive in the order they were written.
  const queue = (conversationId, clientId) => {
    const next = (sendQueueRef.current.get(conversationId) ?? Promise.resolve()).then(() => deliver(clientId));
    sendQueueRef.current.set(conversationId, next);
  };
  const send = (body, files = []) => {
    if (effectiveBlockStatus !== 'none' || !activeConversationId || (!body.trim() && !files.length)) return;
    const clientId = crypto.randomUUID();
    outboxRef.current.set(clientId, { conversationId: activeConversationId, body, files });
    writeMessages(activeConversationId, (list) => [...list, {
      id: `temp-${clientId}`, client_id: clientId, conversation_id: activeConversationId, sender_id: user.id, body, status: 'sending',
      attachments: files.map((file) => ({ type: file.type, filename: file.filename, size_bytes: file.compressedSize, width: file.prepared?.width, height: file.prepared?.height, preview_url: file.previewUrl })),
      created_at: new Date().toISOString(),
    }]);
    if (ablyRef.current) publishTyping(ablyRef.current, activeConversationId, user.id, 'stop');
    clearTypingState(activeConversationId);
    queue(activeConversationId, clientId);
  };
  const retry = (message) => {
    writeMessages(message.conversation_id, (list) => list.map((m) => (m.client_id === message.client_id ? { ...m, status: 'sending', problem: undefined } : m)));
    queue(message.conversation_id, message.client_id);
  };
  const discard = (message) => {
    outboxRef.current.delete(message.client_id);
    writeMessages(message.conversation_id, (list) => list.filter((m) => m.client_id !== message.client_id));
  };
  const applyChange = (message) => {
    writeMessages(message.conversation_id, (list) => upsertMessage(list, message));
    setConversations((prev) => prev.map((c) => (c.id === message.conversation_id && c.last_message?.created_at === message.created_at
      ? { ...c, last_message: { ...c.last_message, body: message.body, deleted_at: message.deleted_at } } : c)));
  };

  const reloadConversation = async (conversationId) => {
    const detail = await chatFetchConversation(conversationId);
    const next = keepUnsent(detail.messages ?? [], convCacheRef.current.get(conversationId)?.messages);
    saveConvCache(conversationId, detail, next, { lastDeltaCheckedAt: Date.now() });
    mergeProfiles(detail.profiles);
    if (activeConvIdRef.current === conversationId) { setActiveDetail(detail); setMessages(next); }
    const { name, description, avatar_url } = detail.conversation ?? {};
    setConversations((prev) => prev.map((c) => (c.id === conversationId ? { ...c, name, description, avatar_url } : c)));
    return detail;
  };
  const changeGroup = (fn, done) => act(async () => { await fn(); await reloadConversation(activeConversationId); }, done);
  const invite = async (userId, note = '') => {
    await chatInviteToGroup(activeConversationId, userId, note);
    await reloadConversation(activeConversationId);
  };

  const createGroup = async ({ avatarFile, members, ...payload }) => {
    const { conversation } = await chatCreateGroup(payload);
    if (!conversation?.id) throw new Error('The group could not be created. Try again.');
    setConversations((prev) => [{ ...conversation, type: 'group' }, ...prev.filter((c) => c.id !== conversation.id)]);
    const jobs = members.map((id) => chatInviteToGroup(conversation.id, id, ''));
    if (avatarFile) jobs.push(uploadGroupAvatar(conversation.id, avatarFile).then((path) => chatUpdateGroup(conversation.id, { avatar_url: path })));
    const failed = (await Promise.allSettled(jobs)).filter((r) => r.status === 'rejected').length;
    await refreshAblyAuth().catch(() => {});
    await openConversation(conversation.id);
    if (avatarFile) await reloadConversation(conversation.id).catch(() => {});
    setToast(failed
      ? { type: 'error', text: 'The group is ready, but some invites or its photo did not go through. Add them from its details.' }
      : { type: 'success', text: members.length ? 'Group created and invites sent.' : 'Group created.' });
  };

  Object.assign(notificationHandlersRef.current, { applyChange, leaveList });
  const cancelRequest = (id) => act(async () => { await chatCancelContact(id); setSentRequests((prev) => prev.filter((r) => r.id !== id)); }, 'Request cancelled.');
  const mute = (conversation, muted) => act(async () => {
    await chatMuteConversation(conversation.id, muted);
    setConversations((prev) => prev.map((c) => (c.id === conversation.id ? { ...c, membership: { ...c.membership, muted } } : c)));
  });
  const report = (userId, itemId) => setReporting({ name: profileLabel(profiles[userId]), context: 'chat', contextId: activeConversationId, subjectId: userId, itemId });

  const respondDirect = (id, action) => act(async () => {
    const res = await chatRespondDirectRequest(id, action);
    applyDirectRequestRealtime({ request_id: id, ...res });
    if (action !== 'accept') return;
    await refreshAblyAuth().catch(() => {});
    if (res.conversation_id) { setView('inbox'); await openConversation(res.conversation_id); }
  }, action === 'accept' ? null : 'Request declined. They are not told.');
  const respondGroup = (id, action) => act(async () => {
    const res = await chatRespondGroupInvite(id, action);
    removeGroupInviteLocally(id);
    if (action !== 'accept') return;
    applyMemberAdded(res);
    await refreshAblyAuth().catch(() => {});
    await loadBootstrap(true);
    if (res.conversation_id) { setView('inbox'); await openConversation(res.conversation_id); }
  }, action === 'accept' ? null : 'Invite declined.');

  const value = {
    unreadTotal,
    connections: displayContacts.filter((c) => !blockedIds.has(c.user_id)),
    loadConnections: loadBootstrap,
    blockedIds,
    openConversation,
    openChat: () => navigate(routes.messages),
    openPeopleSection: (section = 'contacts') => {
      setView('inbox');
      setDialog(section === 'blocked' ? 'blocked' : 'new');
      navigate(routes.messages);
    },
  };

  if (!user || hideChat) return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;

  const incoming = directRequests.filter((r) => r.recipient_id === user.id).length + groupInvites.filter((i) => i.invited_user_id === user.id).length;
  const activeName = isGroup ? activeConv?.name || 'Group' : profileLabel(profiles[activeDetail?.peer_id]);
  const conversation = activeConv && {
    ...activeConv, name: activeConv.name, members: activeDetail.members ?? [],
    member_count: activeDetail.members?.filter((m) => m.status === 'active').length,
  };

  const list = view === 'requests'
    ? <ChatRequests directRequests={directRequests} sentRequests={sentRequests} onCancel={cancelRequest} groupInvites={groupInvites} profiles={profiles} currentUserId={user.id} busy={apiBusy}
      onBack={() => setView('inbox')} onRespondDirect={respondDirect} onRespondGroup={respondGroup} onBlock={askBlock} />
    : <ChatInbox conversations={conversations} profiles={profiles} currentUserId={user.id} activeId={activeConversationId} loading={loading && !conversations.length}
      requestCount={incoming} hasRequests={directRequests.length + groupInvites.length + sentRequests.length > 0} expanded={expanded}
      onSelect={openConversation} onOpenRequests={() => setView('requests')} onMinimise={() => { setDetails(null); setMinimised(true); navigate(returnPathRef.current || routes.selector); }}
      onDialog={(name) => { setAddTarget(''); setDialog(name); }} onMute={mute}
      onDelete={askDelete} onLeave={askLeave} />;

  const thread = activeConversationId && <ChatConversation key={activeConversationId}
    conversation={conversation} title={activeName} messages={messages} profiles={profiles} currentUserId={user.id} typingNames={typingNames} onlineCount={onlineCount}
    peerId={activeDetail?.peer_id} peerOnline={!isGroup && showOnlineStatus && effectiveBlockStatus === 'none' ? peerOnline : null} isGroup={isGroup}
    blockStatus={isGroup ? 'none' : effectiveBlockStatus} peerLastReadAt={isGroup ? null : peerLastReadAt} deliveredAtByMessageId={isGroup ? {} : deliveredAtByMessageId}
    readUpTo={readUpTo} loading={convLoading} error={convError} onReload={() => openConversation(activeConversationId)} detailsOpen={!!details}
    onBack={backToMain} onToggleDetails={() => setDetails(details ? null : {})} onOpenProfile={(userId) => setDetails(isGroup ? { userId } : {})}
    onSend={send} onRetry={retry} onDiscard={discard}
    onEditMessage={async (id, body) => applyChange((await chatEditMessage(id, body)).message)}
    onDeleteMessage={(id) => setConfirm({ title: 'Delete this message?', action: 'Delete', text: 'It disappears for everyone in this chat.', run: () => act(async () => applyChange((await chatDeleteMessage(id)).message)) })}
    onTyping={(mode) => { if (effectiveBlockStatus === 'none' && ablyRef.current) publishTyping(ablyRef.current, activeConversationId, user.id, mode); }}
    onBlock={() => askBlock(activeDetail.peer_id)} onUnblock={() => unblock(activeDetail.peer_id)} onReport={report} blockedIds={blockedIds} busy={apiBusy}
    onDeleteChat={() => askDelete(activeConv)} onLeave={() => askLeave(activeConv)} />;

  const personId = details && conversation && (details.userId || (!isGroup && activeDetail.peer_id));
  const personConversation = personId && conversations.find((c) => c.type === 'direct' && c.members?.some((m) => m.user_id === personId));
  const detailsPane = details && conversation && (personId
    ? <ChatProfileDrawer key={personId} profile={profiles[personId]} userId={personId} isSelf={personId === user.id} isBlocked={blockedIds.has(personId)}
      role={isGroup ? activeDetail.members?.find((m) => m.user_id === personId)?.role : null} online={personId === activeDetail.peer_id && showOnlineStatus ? peerOnline : null}
      conversationId={isGroup ? null : activeConversationId} messages={isGroup ? [] : messages} busy={apiBusy}
      onBack={details.userId ? () => setDetails({}) : null} onClose={() => setDetails(null)}
      onMessage={isGroup ? () => { if (personConversation) openConversation(personConversation.id); else { setAddTarget(profiles[personId]?.handle ? `@${profiles[personId].handle}` : ''); setDialog('new'); } } : null}
      onBlock={() => askBlock(personId)} onUnblock={() => unblock(personId)} onReport={() => report(personId)} onDelete={isGroup ? null : () => askDelete(activeConv)} />
    : <ChatGroupSettings key={activeConversationId} conversation={conversation} members={activeDetail.members ?? []} pendingInvites={activeDetail.pending_invites ?? []} messages={messages}
      profiles={profiles} currentUserId={user.id} myRole={activeDetail.my_membership?.role} busy={apiBusy} onClose={() => setDetails(null)} onOpenProfile={(userId) => setDetails({ userId })}
      onSave={(payload) => changeGroup(() => chatUpdateGroup(activeConversationId, payload), 'Group updated.')}
      onPhoto={(file) => changeGroup(async () => chatUpdateGroup(activeConversationId, { avatar_url: await uploadGroupAvatar(activeConversationId, file) }), 'Group photo updated.')}
      onInvite={() => setDialog('invite')}
      onPromote={(id) => changeGroup(() => chatPromoteMember(activeConversationId, id))} onDemote={(id) => changeGroup(() => chatDemoteMember(activeConversationId, id))}
      onRemove={(id) => setConfirm({ title: `Remove ${profileLabel(profiles[id])}?`, action: 'Remove', text: 'They leave the group and stop getting its messages.', run: () => changeGroup(() => chatRemoveMember(activeConversationId, id), 'Member removed.') })}
      onLeave={() => askLeave(activeConv)} onArchive={() => askArchive(activeConv)} />);

  const closeDialog = (next) => { if (!next) setDialog(null); };
  const surface = <>
    <ChatPanel open={open} expanded={expanded} onExpand={() => navigate(routes.messages)} onClose={() => { setMinimised(false); backToMain(); }}
      view={detailsPane ? 'details' : thread ? 'thread' : 'list'} list={list} thread={thread} details={detailsPane} home={!loading && <ChatHome people={value.connections} currentUserId={user.id} onOpen={openConversation} onDialog={(name) => { setAddTarget(''); setDialog(name); }} />} toast={toast} />
    <Dialog open={open && dialog === 'new'} onOpenChange={closeDialog} title="New message" width={480} className="chat-dialog">
      <ChatPeople key={addTarget} target={addTarget} contacts={displayContacts.filter((c) => !blockedIds.has(c.user_id))} profiles={profiles} onOpenChat={openConversation}
        onRequest={async (target, note) => { await chatRequestContact(target, note); await refreshRequests().catch(() => {}); }} onNewGroup={() => setDialog('group')} />
    </Dialog>
    <Dialog open={open && dialog === 'invite'} onOpenChange={closeDialog} title={`Add people to ${activeName}`} width={480} className="chat-dialog">
      <ChatPeople groupId={activeConversationId} loadContacts={() => chatFetchContactsForGroupInvite(activeConversationId)} profiles={profiles} onRequest={invite} />
    </Dialog>
    <Dialog open={open && dialog === 'group'} onOpenChange={closeDialog} title="New group" width={480} className="chat-dialog">
      <ChatCreateGroupForm contacts={displayContacts.filter((c) => !blockedIds.has(c.user_id))} profiles={profiles} onCreate={createGroup} />
    </Dialog>
    <Dialog open={open && dialog === 'blocked'} onOpenChange={closeDialog} title="Blocked people" description="They can't message you or send you requests." width={440} className="chat-dialog">
      <BlockedPeople blocked={blockedList} profiles={profiles} onUnblock={unblock} busy={apiBusy} />
    </Dialog>
    <ReportDialog target={reporting} onClose={() => setReporting(null)} onBlock={reporting && !blockedIds.has(reporting.subjectId) ? () => askBlock(reporting.subjectId) : null} />
    <Dialog open={!!confirm} onOpenChange={(next) => { if (!next) setConfirm(null); }} title={confirm?.title ?? ''} description={confirm?.text} width={420}
      footer={<><Button onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" busy={apiBusy} onClick={async () => { await confirm.run(); setConfirm(null); }}>{confirm?.action}</Button></>} />
  </>;
  return <ChatContext.Provider value={{ ...value, surface, expanded }}>
    {children}
  </ChatContext.Provider>;
}
