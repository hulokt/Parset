// In-app messaging: inbox, realtime via Ably, and floating chat panel.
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
  chatSearchUsers,
  chatSendDirectRequest,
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
import ChatPanel from './ChatPanel';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import ChatInbox from './ChatInbox';
import ChatRequests from './ChatRequests';
import ChatPeople from './ChatPeople';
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
        email: p?.email ?? null,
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

const NAV = [
  { id: 'chats', label: 'Chats' },
  { id: 'requests', label: 'Requests' },
  { id: 'people', label: 'People' },
];

const STALE_MS = 45_000;
const ChatContext = createContext(null);

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within ChatProvider');
  return ctx;
}

export default function ChatProvider({ children }) {
  const reduceMotion = useReducedMotion();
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
  const [tab, setTab] = useState('chats');
  const [peopleSection, setPeopleSection] = useState('contacts');
  const [screen, setScreen] = useState('main');
  const [conversations, setConversations] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [profiles, setProfiles] = useState({});
  const [directRequests, setDirectRequests] = useState([]);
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
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const [apiBusy, setApiBusy] = useState(false);
  const [chatSettings, setChatSettings] = useState(null);
  const [blockedList, setBlockedList] = useState([]);
  const [toast, setToast] = useState(null);
  const [profileTarget, setProfileTarget] = useState(null);
  const [showCreateGroup, setShowCreateGroup] = useState(false);

  const ablyRef = useRef(null);
  const unsubConvRef = useRef(null);
  const bootstrapAtRef = useRef(0);
  const convCacheRef = useRef(new Map());
  const convNeedsDeltaRef = useRef(new Map());
  const subscribedConvIdRef = useRef(null);
  const markReadTimerRef = useRef(null);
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
    setDirectRequests((data.direct_requests ?? []).filter((r) => r.status === 'pending'));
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
    setDirectRequests((data.direct_requests ?? []).filter((r) => r.status === 'pending'));
    setGroupInvites((data.group_invites ?? []).filter((i) => i.status === 'pending'));
    mergeProfiles(data.profiles);
  }, [user?.id, mergeProfiles]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  const blockedIds = useMemo(
    () => new Set(blockedList.map((b) => b.blocked_id)),
    [blockedList],
  );

  const effectiveBlockStatus = useMemo(() => {
    if (!activeDetail || activeDetail.conversation?.type === 'group') return 'none';
    if (activeDetail.block_status === 'blocked_you') return 'blocked_you';
    const peerId = activeDetail.peer_id;
    if (peerId && blockedIds.has(peerId)) return 'you_blocked';
    return activeDetail.block_status ?? 'none';
  }, [activeDetail, blockedIds]);

  const displayContacts = useMemo(() => {
    if (contacts.length) return contacts;
    return deriveContactsFromConversations(conversations, profiles, user?.id);
  }, [contacts, conversations, profiles, user?.id]);

  const openProfile = useCallback((userId, opts = {}) => {
    if (!userId) return;
    setProfileTarget({ userId, role: opts.role ?? null, conversationId: opts.conversationId ?? null });
  }, []);

  const closeProfile = useCallback(() => setProfileTarget(null), []);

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
          email: data.new_member_email,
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
    const lastApi = lastMarkReadApiAtRef.current.get(conversationId) ?? 0;
    if (Date.now() - lastApi < MARK_READ_MIN_MS) return;

    clearTimeout(markReadTimerRef.current);
    markReadTimerRef.current = setTimeout(async () => {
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
    }, 600);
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
    const latest = cache?.messages?.[cache.messages.length - 1];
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

  const subscribeActiveConversation = useCallback(
    async (conversationId, detail, blockStatus) => {
      if (!ablyRef.current || !user?.id) return;
      if (subscribedConvIdRef.current === conversationId) return;

      if (unsubConvRef.current) await unsubConvRef.current();
      subscribedConvIdRef.current = conversationId;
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
            if (msg.sender_id === user.id) return;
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
    [user?.id, scheduleMarkReadIfNeeded, applyMemberAdded, handleTypingStart, handleTypingStop, markMessageDeliveredOnce],
  );

  notificationHandlersRef.current = {
    markMessageDeliveredOnce,
    scheduleMarkReadIfNeeded,
    applyMemberAdded,
    applyDirectRequestRealtime,
    refreshRequests,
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
              if (msg.sender_id !== user.id) {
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
            if (eventName === 'member-added') {
              h.applyMemberAdded?.(data);
              return;
            }
            if (eventName === 'direct-request-accepted') {
              h.applyDirectRequestRealtime?.(data);
              refreshAblyAuth().catch(() => {});
              return;
            }
            if (
              eventName === 'direct-request-declined' ||
              eventName === 'direct-request-canceled' ||
              eventName === 'direct-request-blocked'
            ) {
              h.applyDirectRequestRealtime?.(data);
              return;
            }
            if (eventName === 'request-created') {
              if (data?.request?.status === 'pending') {
                setDirectRequests((prev) => {
                  const filtered = prev.filter((r) => r.id !== data.request.id);
                  return [data.request, ...filtered];
                });
              }
              return;
            }
            if (eventName.startsWith('group-invite')) {
              h.refreshRequests?.();
            }
          },
        });
      } catch {
        /* optional */
      }
    })();
    return () => {
      cancelled = true;
      unsubNotifications();
    };
  }, [user?.id, session, open]);

  useEffect(() => {
    if (!user?.id || !session || hideChat) return;
    if (open) loadBootstrap();
  }, [user?.id, session, open, hideChat, loadBootstrap]);

  const openConversation = useCallback(
    async (conversationId) => {
      if (!user?.id || !session) return;
      setActiveConversationId(conversationId);
      setScreen('conversation');
      setSendError(null);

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
        const nextMessages = detail.messages ?? [];
        saveConvCache(conversationId, detail, nextMessages, {
          lastFetchedAt: Date.now(),
          lastDeltaCheckedAt: Date.now(),
          needsDelta: false,
        });
        convNeedsDeltaRef.current.delete(conversationId);

        if (activeConvIdRef.current === conversationId) {
          setActiveDetail(detail);
          setMessages(nextMessages);
          setPeerLastReadAt(detail.peer_last_read_at ?? null);
          if (detail.delivery_receipts && detail.peer_id) {
            setDeliveredAtByMessageId(applyDeliveryReceipts(detail.delivery_receipts, detail.peer_id));
          }
          mergeProfiles(detail.profiles);
          scheduleMarkReadIfNeeded(conversationId, nextMessages, detail.my_membership?.last_read_at);
          if (ablyRef.current) {
            await subscribeActiveConversation(conversationId, detail, detail.block_status ?? 'none');
          }
        }
      } finally {
        setConvLoading(false);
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
    setScreen('main');
    setActiveConversationId(null);
    setActiveDetail(null);
    setMessages([]);
    setPeerOnline(false);
    setPeerLastReadAt(null);
    setDeliveredAtByMessageId({});
    setTypingUserIds([]);
    closeProfile();
    subscribedConvIdRef.current = null;
    if (unsubConvRef.current) {
      unsubConvRef.current();
      unsubConvRef.current = null;
    }
    if (activeConvIdRef.current) clearTypingState(activeConvIdRef.current);
  }, [closeProfile]);

  useEffect(() => {
    if (hideChat || expanded) setMinimised(false);
    if (!hideChat && !expanded) returnPathRef.current = currentPath;
  }, [hideChat, expanded, currentPath]);

  const unreadTotal = useMemo(() => {
    const chatUnread = conversations.reduce((s, c) => s + (c.unread_count ?? 0), 0);
    const reqUnread =
      directRequests.filter((r) => r.recipient_id === user?.id && r.status === 'pending').length +
      groupInvites.filter((i) => i.invited_user_id === user?.id && i.status === 'pending').length;
    return chatUnread + reqUnread;
  }, [conversations, directRequests, groupInvites, user?.id]);

  const typingNames = typingUserIds.map((id) => {
    const p = profiles[id];
    return p?.label || p?.email || 'Someone';
  });

  const activeConv = activeDetail?.conversation;
  const isGroup = activeConv?.type === 'group';
  const showOnlineStatus = chatSettings?.show_online_status !== false;

  const withBusy = async (fn) => {
    setApiBusy(true);
    try {
      return await fn();
    } finally {
      setApiBusy(false);
    }
  };

  const nav = screen === 'main' && (
    <nav className="chat-nav" aria-label="Message sections"><LayoutGroup id="parset-messages">
      {NAV.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`chat-nav-btn ${tab === t.id ? 'active' : ''}`}
          aria-pressed={tab === t.id}
          onClick={() => setTab(t.id)}
        >
          {t.label}
          {tab === t.id && <motion.span className="chat-nav-indicator" layoutId={reduceMotion ? undefined : 'current-tab'} aria-hidden="true" />}
          {t.id === 'requests' && unreadTotal > 0 && tab !== 'requests' && ' •'}
        </button>
      ))}
    </LayoutGroup></nav>
  );

  let body = null;
  if (screen === 'conversation' && activeDetail) {
    body = (
      <ChatConversation
        conversation={{
          ...activeConv,
          avatar_url: activeDetail.conversation?.avatar_url ?? activeConv?.avatar_url,
          members: activeDetail.members,
          member_count: activeDetail.members?.filter((m) => m.status === 'active').length,
        }}
        messages={messages}
        profiles={profiles}
        currentUserId={user.id}
        typingNames={typingNames}
        onlineCount={onlineCount}
        peerOnline={!isGroup && showOnlineStatus && effectiveBlockStatus === 'none' ? peerOnline : null}
        isGroup={isGroup}
        blockStatus={!isGroup ? effectiveBlockStatus : 'none'}
        peerLastReadAt={!isGroup ? peerLastReadAt : null}
        deliveredAtByMessageId={!isGroup ? deliveredAtByMessageId : {}}
        onBack={backToMain}
        onOpenSettings={isGroup ? () => setScreen('groupSettings') : undefined}
        onOpenProfile={openProfile}
        onDeleteChat={
          !isGroup
            ? () =>
                withBusy(async () => {
                  const convId = activeConversationId;
                  const peerId = activeDetail?.peer_id;
                  await chatDeleteDirectChat(convId);
                  removeConversationFromList(convId);
                  if (peerId) {
                    setContacts((prev) => prev.filter((c) => c.user_id !== peerId));
                  }
                  backToMain();
                  setToast({ type: 'success', text: 'Chat deleted from your inbox.' });
                })
            : undefined
        }
        onUnblock={
          !isGroup && effectiveBlockStatus === 'you_blocked' && activeDetail?.peer_id
            ? () =>
                withBusy(async () => {
                  const peerId = activeDetail.peer_id;
                  await chatUnblockUser(peerId);
                  setBlockedList((prev) => prev.filter((b) => b.blocked_id !== peerId));
                  const nextDetail = { ...activeDetail, block_status: 'none' };
                  setActiveDetail(nextDetail);
                  convCacheRef.current.delete(activeConversationId);
                  if (activeConversationId) {
                    await subscribeActiveConversation(activeConversationId, nextDetail, 'none');
                  }
                  setToast({ type: 'success', text: 'User unblocked.' });
                })
            : undefined
        }
        onSend={async (bodyText, pendingItems = []) => {
          if (effectiveBlockStatus !== 'none') return;
          const hasText = bodyText && /\S/.test(bodyText);
          const hasPending = pendingItems?.length > 0;
          if (!hasText && !hasPending) return;
          setSending(true);
          setSendError(null);
          const clientId = crypto.randomUUID();
          let attachments = [];
          try {
            if (hasPending) {
              attachments = await uploadPreparedAttachments(activeConversationId, pendingItems);
              pendingItems.forEach((item) => {
                if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
              });
            }
            const optimistic = {
              id: `temp-${clientId}`,
              client_id: clientId,
              conversation_id: activeConversationId,
              sender_id: user.id,
              body: bodyText || '',
              attachments,
              created_at: new Date().toISOString(),
              sender_name: 'You',
            };
            setMessages((prev) => {
              const next = upsertMessage(prev, optimistic);
              const cache = convCacheRef.current.get(activeConversationId);
              if (cache) {
                convCacheRef.current.set(
                  activeConversationId,
                  patchCacheMessages(cache, next, { needsDelta: false }),
                );
              }
              return next;
            });
            const { message } = await chatSendMessage(
              activeConversationId,
              bodyText || '',
              clientId,
              attachments,
            );
            setMessages((prev) => {
              const next = upsertMessage(prev, message);
              const cache = convCacheRef.current.get(activeConversationId);
              if (cache) {
                convCacheRef.current.set(
                  activeConversationId,
                  patchCacheMessages(cache, next, {
                    needsDelta: false,
                    lastFetchedAt: Date.now(),
                  }),
                );
              }
              return next;
            });
            publishTyping(ablyRef.current, activeConversationId, user.id, 'stop');
            clearTypingState(activeConversationId);
            setConversations((prev) =>
              patchInboxLastMessage(prev, activeConversationId, message, activeConversationId),
            );
          } catch (e) {
            setMessages((prev) => prev.filter((m) => m.client_id !== clientId));
            setSendError(e.message);
            throw e;
          } finally {
            setSending(false);
          }
        }}
        onEditMessage={async (messageId, bodyText) => {
          const { message } = await chatEditMessage(messageId, bodyText);
          setMessages((prev) => upsertMessage(prev, message));
        }}
        onDeleteMessage={async (messageId) => {
          const { message } = await chatDeleteMessage(messageId);
          setMessages((prev) => upsertMessage(prev, message));
        }}
        onTyping={(mode) => {
          if (effectiveBlockStatus !== 'none') return;
          if (ablyRef.current && activeConversationId) {
            publishTyping(ablyRef.current, activeConversationId, user.id, mode);
          }
        }}
        sending={sending}
        sendError={sendError}
        loading={convLoading}
      />
    );
  } else if (screen === 'groupSettings' && activeDetail) {
    body = (
      <ChatGroupSettings
        conversation={{
          ...activeConv,
          avatar_url: activeDetail.conversation?.avatar_url ?? activeConv?.avatar_url,
        }}
        members={activeDetail.members ?? []}
        pendingInvites={activeDetail.pending_invites}
        profiles={profiles}
        currentUserId={user.id}
        myRole={activeDetail.my_membership?.role}
        onBack={() => setScreen('conversation')}
        onSave={(payload) =>
          withBusy(async () => {
            await chatUpdateGroup(activeConversationId, payload);
            convCacheRef.current.delete(activeConversationId);
            const detail = await chatFetchConversation(activeConversationId);
            convCacheRef.current.set(activeConversationId, detail);
            setActiveDetail(detail);
            mergeProfiles(detail.profiles);
            setConversations((prev) =>
              prev.map((c) =>
                c.id === activeConversationId
                  ? {
                    ...c,
                    name: detail.conversation?.name,
                    description: detail.conversation?.description,
                    avatar_url: detail.conversation?.avatar_url,
                  }
                  : c,
              ),
            );
          })
        }
        onUploadGroupPhoto={
          isGroup && activeConversationId
            ? async (file) => {
                const path = await uploadGroupAvatar(activeConversationId, file);
                await chatUpdateGroup(activeConversationId, { avatar_url: path });
                const detail = await chatFetchConversation(activeConversationId);
                setActiveDetail(detail);
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === activeConversationId
                      ? { ...c, avatar_url: detail.conversation?.avatar_url }
                      : c,
                  ),
                );
                return detail.conversation?.avatar_url;
              }
            : undefined
        }
        onInvite={(uid, msg) =>
          withBusy(async () => {
            await chatInviteToGroup(activeConversationId, uid, msg);
            await refreshRequests();
            convCacheRef.current.delete(activeConversationId);
            const detail = await chatFetchConversation(activeConversationId);
            convCacheRef.current.set(activeConversationId, detail);
            setActiveDetail(detail);
          })
        }
        onLoadContacts={() => chatFetchContactsForGroupInvite(activeConversationId)}
        onRemove={(uid) =>
          withBusy(async () => {
            await chatRemoveMember(activeConversationId, uid);
            convCacheRef.current.delete(activeConversationId);
            const detail = await chatFetchConversation(activeConversationId);
            setActiveDetail(detail);
            setMessages(detail.messages ?? []);
          })
        }
        onPromote={(uid) =>
          withBusy(async () => {
            await chatPromoteMember(activeConversationId, uid);
            const detail = await chatFetchConversation(activeConversationId);
            setActiveDetail(detail);
            mergeProfiles(detail.profiles);
          })
        }
        onDemote={(uid) =>
          withBusy(async () => {
            await chatDemoteMember(activeConversationId, uid);
            const detail = await chatFetchConversation(activeConversationId);
            setActiveDetail(detail);
            mergeProfiles(detail.profiles);
          })
        }
        onLeave={() =>
          withBusy(async () => {
            await chatLeaveGroup(activeConversationId);
            backToMain();
            removeConversationFromList(activeConversationId);
          })
        }
        onArchive={() =>
          withBusy(async () => {
            await chatArchiveGroup(activeConversationId);
            backToMain();
            removeConversationFromList(activeConversationId);
          })
        }
        onSearch={(q, gid) => chatSearchUsers(q, gid)}
        onOpenProfile={(uid, opts) => openProfile(uid, opts)}
        loading={apiBusy}
      />
    );
  } else if (tab === 'chats') {
    body = (
      <>
        <ChatInbox
          conversations={conversations}
          profiles={profiles}
          currentUserId={user.id}
          activeId={activeConversationId}
          onSelect={openConversation}
          onStartChat={() => {
            setTab('people');
            setPeopleSection('find');
          }}
          onOpenContacts={() => {
            setTab('people');
            setPeopleSection('contacts');
          }}
          onFindPeople={() => {
            setTab('people');
            setPeopleSection('find');
          }}
          onCreateGroup={() => setShowCreateGroup(true)}
        />
        {showCreateGroup && (
          <div className="chat-overlay-panel">
            <div className="chat-overlay-panel__header">
              <h3>Create group</h3>
              <button
                type="button"
                className="chat-icon-btn"
                aria-label="Close"
                onClick={() => setShowCreateGroup(false)}
              >
                ×
              </button>
            </div>
            <ChatCreateGroupForm
              loading={apiBusy}
              onCancel={() => setShowCreateGroup(false)}
              onCreateGroup={(payload) =>
                withBusy(async () => {
                  const { avatarFile, ...groupPayload } = payload;
                  const { conversation } = await chatCreateGroup(groupPayload);
                  let created = conversation;
                  if (conversation?.id && avatarFile) {
                    const path = await uploadGroupAvatar(conversation.id, avatarFile);
                    await chatUpdateGroup(conversation.id, { avatar_url: path });
                    const detail = await chatFetchConversation(conversation.id);
                    created = detail.conversation ?? conversation;
                    mergeProfiles(detail.profiles);
                  }
                  setShowCreateGroup(false);
                  if (created?.id) {
                    setConversations((prev) => [
                      { ...created, type: 'group' },
                      ...prev.filter((c) => c.id !== created.id),
                    ]);
                    await refreshAblyAuth().catch(() => {});
                    await openConversation(created.id);
                  }
                })
              }
            />
          </div>
        )}
      </>
    );
  } else if (tab === 'requests') {
    body = (
      <ChatRequests
        directRequests={directRequests}
        groupInvites={groupInvites}
        profiles={profiles}
        currentUserId={user.id}
        onRespondDirect={(id, action) =>
          withBusy(async () => {
            const res = await chatRespondDirectRequest(id, action);
            applyDirectRequestRealtime(res);
            if (action === 'accept') {
              await refreshAblyAuth().catch(() => {});
              if (res.conversation_id) await openConversation(res.conversation_id);
            }
          })
        }
        onRespondGroup={(id, action) =>
          withBusy(async () => {
            const res = await chatRespondGroupInvite(id, action);
            removeGroupInviteLocally(id);
            if (action === 'accept') {
              applyMemberAdded(res);
              await refreshAblyAuth().catch(() => {});
              if (res.conversation_id) await openConversation(res.conversation_id);
            }
          })
        }
        onBlock={(blockedId) =>
          withBusy(async () => {
            await chatBlockUser(blockedId);
            setDirectRequests((prev) =>
              prev.filter(
                (r) => r.sender_id !== blockedId && r.recipient_id !== blockedId,
              ),
            );
            setBlockedList((prev) => [
              ...prev.filter((b) => b.blocked_id !== blockedId),
              { blocked_id: blockedId },
            ]);
            setContacts((prev) => prev.filter((c) => c.user_id !== blockedId));
          })
        }
      />
    );
  } else if (tab === 'people') {
    body = (
      <ChatPeople
        contacts={displayContacts}
        blocked={blockedList}
        blockedIds={blockedIds}
        profiles={profiles}
        initialSection={peopleSection}
        onOpenChat={(conversationId) => openConversation(conversationId)}
        onOpenProfile={openProfile}
        onBlock={(blockedId) =>
          withBusy(async () => {
            await chatBlockUser(blockedId);
            setBlockedList((prev) => [
              ...prev.filter((b) => b.blocked_id !== blockedId),
              { blocked_id: blockedId },
            ]);
            if (activeDetail?.peer_id === blockedId) {
              setActiveDetail((prev) => (prev ? { ...prev, block_status: 'you_blocked' } : prev));
              convCacheRef.current.delete(activeConversationId);
              publishTyping(ablyRef.current, activeConversationId, user.id, 'stop');
              clearTypingState(activeConversationId);
              if (activeConversationId && activeDetail) {
                subscribeActiveConversation(
                  activeConversationId,
                  { ...activeDetail, block_status: 'you_blocked' },
                  'you_blocked',
                );
              }
            }
            setToast({ type: 'success', text: 'User blocked.' });
          })
        }
        onUnblock={(blockedId) =>
          withBusy(async () => {
            await chatUnblockUser(blockedId);
            setBlockedList((prev) => prev.filter((b) => b.blocked_id !== blockedId));
            if (activeDetail?.peer_id === blockedId) {
              const nextDetail = { ...activeDetail, block_status: 'none' };
              setActiveDetail(nextDetail);
              convCacheRef.current.delete(activeConversationId);
              if (activeConversationId) {
                subscribeActiveConversation(activeConversationId, nextDetail, 'none');
              }
            }
            setToast({ type: 'success', text: 'User unblocked.' });
          })
        }
        onSearch={(q) => chatSearchUsers(q)}
        onSendRequest={(recipientId, message) =>
          withBusy(async () => {
            await chatSendDirectRequest(recipientId, message);
            await refreshRequests();
          })
        }
        sending={apiBusy}
        busy={apiBusy}
      />
    );
  }

  const profileUserId = profileTarget?.userId;
  const profileData = profileUserId ? profiles[profileUserId] : null;
  const profileMember = activeDetail?.members?.find((m) => m.user_id === profileUserId);
  const profileConvId = profileTarget?.conversationId
    || displayContacts.find((c) => c.user_id === profileUserId)?.conversation_id;
  const profileIsBlocked = profileUserId ? blockedIds.has(profileUserId) : false;

  const panelTitle =
    screen === 'conversation'
      ? 'Conversation'
      : screen === 'groupSettings'
        ? 'Group settings'
        : 'Messages';

  const value = {
    unreadTotal,
    openChat: () => navigate(routes.messages),
    openPeopleSection: (section = 'contacts') => {
      setScreen('main');
      setTab('people');
      setPeopleSection(section);
      setShowCreateGroup(false);
      navigate(routes.messages);
    },
  };

  if (!user) {
    return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
  }

  if (hideChat) {
    return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
  }

  const surface = (
      <ChatPanel
        open={open}
        expanded={expanded}
        onExpand={() => navigate(routes.messages)}
        onMinimise={() => { setMinimised(true); navigate(returnPathRef.current || routes.selector); }}
        onClose={() => {
          setMinimised(false);
          backToMain();
        }}
        title={panelTitle}
        nav={nav}
        inboxView={screen === 'main' && tab === 'chats' && !showCreateGroup}
        conversationList={screen === 'conversation' && <div className="chat-rail-list">
          <h3>Conversations</h3>
          <ChatInbox conversations={conversations} profiles={profiles} currentUserId={user.id}
            activeId={activeConversationId} onSelect={openConversation}
            onStartChat={() => { backToMain(); setTab('people'); setPeopleSection('find'); }}
            onOpenContacts={() => { backToMain(); setTab('people'); setPeopleSection('contacts'); }}
            onFindPeople={() => { backToMain(); setTab('people'); setPeopleSection('find'); }}
            onCreateGroup={() => { backToMain(); setTab('chats'); setShowCreateGroup(true); }} />
        </div>}
        toast={toast}
      >
        {loading && screen === 'main' && tab === 'chats' && !conversations.length ? (
          <p className="chat-empty text-sm">Loading…</p>
        ) : (
          body
        )}
        {profileTarget && (
          <ChatProfileDrawer
            profile={profileData}
            userId={profileUserId}
            role={profileTarget.role || profileMember?.role}
            online={profileUserId === activeDetail?.peer_id ? peerOnline : null}
            showOnline={showOnlineStatus && profileUserId === activeDetail?.peer_id}
            isSelf={profileUserId === user.id}
            isBlocked={profileIsBlocked}
            canOpenChat={!!profileConvId && profileConvId !== activeConversationId}
            onClose={closeProfile}
            onOpenChat={() => {
              closeProfile();
              if (profileConvId) openConversation(profileConvId);
            }}
            onBlock={() =>
              withBusy(async () => {
                await chatBlockUser(profileUserId);
                setBlockedList((prev) => [
                  ...prev.filter((b) => b.blocked_id !== profileUserId),
                  { blocked_id: profileUserId },
                ]);
                setContacts((prev) => prev.filter((c) => c.user_id !== profileUserId));
                if (activeDetail?.peer_id === profileUserId) {
                  const nextDetail = { ...activeDetail, block_status: 'you_blocked' };
                  setActiveDetail(nextDetail);
                  convCacheRef.current.delete(activeConversationId);
                  publishTyping(ablyRef.current, activeConversationId, user.id, 'stop');
                  clearTypingState(activeConversationId);
                  if (activeConversationId) {
                    await subscribeActiveConversation(activeConversationId, nextDetail, 'you_blocked');
                  }
                }
                closeProfile();
                setToast({ type: 'success', text: 'User blocked.' });
              })
            }
            onUnblock={() =>
              withBusy(async () => {
                await chatUnblockUser(profileUserId);
                setBlockedList((prev) => prev.filter((b) => b.blocked_id !== profileUserId));
                closeProfile();
                setToast({ type: 'success', text: 'User unblocked.' });
              })
            }
            busy={apiBusy}
          />
        )}
      </ChatPanel>
  );
  return <ChatContext.Provider value={{ ...value, surface, expanded }}>
    {children}
  </ChatContext.Provider>;
}
