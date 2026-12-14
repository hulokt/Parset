// Ably realtime client — token auth via edge function; one shared connection per tab.
import * as Ably from 'ably';
import { fetchAblyToken } from './chatApi';
import {
  conversationMessagesChannel,
  conversationPresenceChannel,
  conversationTypingChannel,
  userNotificationChannel,
} from './channels';

let realtimeClient = null;
let initPromise = null;
let lastTokenFetchAt = 0;
let cachedTokenRequest = null;
const TOKEN_REUSE_MS = 55 * 60 * 1000;

function devPresenceLog(..._args) {
  /* no-op */
}

export function resetAblyClient() {
  if (realtimeClient) {
    realtimeClient.close();
    realtimeClient = null;
  }
  initPromise = null;
  lastTokenFetchAt = 0;
  cachedTokenRequest = null;
}

/** Call only when membership/capabilities change (new group, accept invite). */
export async function refreshAblyAuth() {
  if (!realtimeClient) return;
  lastTokenFetchAt = 0;
  cachedTokenRequest = null;
  const tokenRequest = await fetchAblyToken();
  cachedTokenRequest = tokenRequest;
  lastTokenFetchAt = Date.now();
  await realtimeClient.auth.authorize(tokenRequest);
}

async function getTokenRequest(force = false) {
  const elapsed = Date.now() - lastTokenFetchAt;
  if (!force && cachedTokenRequest && elapsed < TOKEN_REUSE_MS) {
    return cachedTokenRequest;
  }
  const tokenRequest = await fetchAblyToken();
  cachedTokenRequest = tokenRequest;
  lastTokenFetchAt = Date.now();
  return tokenRequest;
}

export async function getAblyClient(userId) {
  const uid = String(userId);
  if (realtimeClient) return realtimeClient;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const tokenRequest = await getTokenRequest(true);
    realtimeClient = new Ably.Realtime({
      clientId: uid,
      authCallback: async (_params, callback) => {
        try {
          callback(null, await getTokenRequest(false));
        } catch (err) {
          callback(err, null);
        }
      },
    });
    return realtimeClient;
  })();

  return initPromise;
}

function attachChannel(channel) {
  return new Promise((resolve, reject) => {
    if (channel.state === 'attached') {
      resolve();
      return;
    }
    channel.attach((err) => (err ? reject(err) : resolve()));
  });
}

function waitForConnection(client) {
  return new Promise((resolve) => {
    if (client.connection.state === 'connected') {
      resolve();
      return;
    }
    const onChange = (stateChange) => {
      if (stateChange.current === 'connected') {
        client.connection.off(onChange);
        resolve();
      }
      if (stateChange.current === 'failed' || stateChange.current === 'closed') {
        client.connection.off(onChange);
        resolve();
      }
    };
    client.connection.on(onChange);
  });
}

export function subscribeNotifications(client, userId, handlers) {
  const channel = client.channels.get(userNotificationChannel(userId));
  const events = [
    'request-created',
    'request-accepted',
    'request-updated',
    'direct-request-accepted',
    'direct-request-declined',
    'direct-request-canceled',
    'direct-request-blocked',
    'group-invite-created',
    'group-invite-accepted',
    'group-invite-updated',
    'member-added',
    'member-removed',
    'group-updated',
    'conversation-updated',
    'new-message',
  ];
  events.forEach((name) => {
    // Closing the chat can interrupt a subscription while the channel is attaching.
    channel.subscribe(name, (msg) => handlers.onNotification?.(name, msg.data)).catch(() => {});
  });
  return () => channel.unsubscribe();
}

/**
 * @param {object} opts
 * @param {string} [opts.peerId] - DM peer user id
 * @param {boolean} [opts.myShowOnline]
 * @param {boolean} [opts.peerShowOnline]
 * @param {boolean} [opts.enterPresence]
 * @param {boolean} [opts.subscribeTyping]
 */
export function subscribeConversation(client, conversationId, currentUserId, handlers, opts = {}) {
  const {
    peerId = null,
    myShowOnline = true,
    peerShowOnline = true,
    enterPresence = true,
    subscribeTyping = true,
  } = opts;
  const uid = String(currentUserId);
  const peerUid = peerId ? String(peerId) : null;

  const msgChannel = client.channels.get(conversationMessagesChannel(conversationId));
  const typingChannel = client.channels.get(conversationTypingChannel(conversationId));
  const presenceChannel = client.channels.get(conversationPresenceChannel(conversationId));

  let offlineTimer = null;
  let cancelled = false;

  const clearOfflineTimer = () => {
    if (offlineTimer) {
      clearTimeout(offlineTimer);
      offlineTimer = null;
    }
  };

  const scheduleOffline = () => {
    clearOfflineTimer();
    offlineTimer = setTimeout(() => {
      handlers.onPeerOnline?.(false);
    }, 2500);
  };

  const onPresenceUpdate = () => {
    presenceChannel.presence.get((err, members) => {
      if (err || cancelled) {
        if (err) devPresenceLog('presence.get error', err.message);
        return;
      }
      devPresenceLog('channel', presenceChannel.name, 'members', (members ?? []).map((m) => ({
        clientId: m.clientId,
        user_id: m.data?.user_id,
      })));
      const others = (members ?? []).filter(
        (m) => m.clientId && String(m.clientId) !== uid,
      );
      const memberMatchesPeer = (m) => {
        if (!peerUid) return false;
        if (String(m.clientId) === peerUid) return true;
        const dataUid = m.data?.user_id ?? m.data?.userId;
        return dataUid && String(dataUid) === peerUid;
      };
      if (peerUid) {
        if (!peerShowOnline) {
          handlers.onPeerOnline?.(false);
          return;
        }
        const peerPresent = others.some(memberMatchesPeer);
        devPresenceLog('peer', peerUid, 'present', peerPresent, 'my', uid);
        if (peerPresent) {
          clearOfflineTimer();
          handlers.onPeerOnline?.(true);
        } else {
          scheduleOffline();
        }
        return;
      }
      handlers.onOnlineCount?.(others.length);
    });
  };

  const onMessageEdited = (data) => {
    if (data?.message) {
      handlers.onMessageEdited?.(data);
    } else if (data?.message_id) {
      handlers.onMessageEdited?.({
        message: {
          id: data.message_id,
          body: data.body,
          edited_at: data.edited_at,
          conversation_id: data.conversation_id,
        },
      });
    }
  };

  const onMessageDeleted = (data) => {
    if (data?.message) {
      handlers.onMessageDeleted?.(data);
    } else if (data?.message_id) {
      handlers.onMessageDeleted?.({
        message: {
          id: data.message_id,
          deleted_at: data.deleted_at,
          conversation_id: data.conversation_id,
          body: '',
        },
      });
    }
  };

  msgChannel.subscribe('new-message', (msg) => handlers.onMessage?.(msg.data));
  msgChannel.subscribe('message-edited', (msg) => onMessageEdited(msg.data));
  msgChannel.subscribe('message-deleted', (msg) => onMessageDeleted(msg.data));
  msgChannel.subscribe('member-added', (msg) => handlers.onMemberAdded?.(msg.data));
  msgChannel.subscribe('read-updated', (msg) => handlers.onReadUpdated?.(msg.data));
  msgChannel.subscribe('conversation-read', (msg) => handlers.onReadUpdated?.(msg.data));
  msgChannel.subscribe('message-delivered', (msg) => handlers.onMessageDelivered?.(msg.data));

  if (subscribeTyping) {
    typingChannel.subscribe('typing-start', (msg) => handlers.onTypingStart?.(msg.data));
    typingChannel.subscribe('typing-stop', (msg) => handlers.onTypingStop?.(msg.data));
  }

  presenceChannel.presence.subscribe('enter', onPresenceUpdate);
  presenceChannel.presence.subscribe('leave', onPresenceUpdate);
  presenceChannel.presence.subscribe('update', onPresenceUpdate);

  let cleanupPresenceInterval = () => {};

  (async () => {
    try {
      await waitForConnection(client);
      if (cancelled) return;
      await attachChannel(msgChannel);
      await attachChannel(typingChannel);
      await attachChannel(presenceChannel);
      if (cancelled) return;

      if (enterPresence && myShowOnline) {
        try {
          await presenceChannel.presence.enter({ user_id: uid });
          devPresenceLog('enter ok', presenceChannel.name, uid);
        } catch (enterErr) {
          devPresenceLog('enter failed, retry', enterErr?.message);
          await new Promise((r) => setTimeout(r, 400));
          if (!cancelled && enterPresence && myShowOnline) {
            await presenceChannel.presence.enter({ user_id: uid }).catch((e) => {
              devPresenceLog('enter retry failed', e?.message);
            });
          }
        }
      }
      onPresenceUpdate();
      const presenceInterval = setInterval(onPresenceUpdate, 8000);
      cleanupPresenceInterval = () => clearInterval(presenceInterval);
    } catch {
      onPresenceUpdate();
    }
  })();

  return async () => {
    cancelled = true;
    clearOfflineTimer();
    cleanupPresenceInterval();
    try {
      if (enterPresence && myShowOnline) {
        await presenceChannel.presence.leave();
        devPresenceLog('leave', presenceChannel.name, uid);
      }
    } catch {
      /* ignore */
    }
    msgChannel.unsubscribe();
    typingChannel.unsubscribe();
    presenceChannel.presence.unsubscribe();
  };
}

const typingState = new Map();

/**
 * @param {'typing' | 'stop' | 'blur'} mode
 */
export function publishTyping(client, conversationId, userId, mode) {
  if (!client || !conversationId) return;
  const channel = client.channels.get(conversationTypingChannel(conversationId));

  let state = typingState.get(conversationId);
  if (!state) {
    state = {
      active: false,
      refreshTimer: null,
      stopTimer: null,
      lastStart: 0,
    };
    typingState.set(conversationId, state);
  };

  const clearRefresh = () => {
    if (state.refreshTimer) {
      clearInterval(state.refreshTimer);
      state.refreshTimer = null;
    }
  };

  const clearStop = () => {
    if (state.stopTimer) {
      clearTimeout(state.stopTimer);
      state.stopTimer = null;
    }
  };

  const sendStop = () => {
    clearRefresh();
    clearStop();
    if (state.active) {
      channel.publish('typing-stop', { user_id: userId });
      state.active = false;
    }
  };

  if (mode === 'typing') {
    clearStop();
    const now = Date.now();
    if (!state.active || now - state.lastStart >= 3000) {
      channel.publish('typing-start', { user_id: userId });
      state.lastStart = now;
      state.active = true;
    }
    if (!state.refreshTimer) {
      state.refreshTimer = setInterval(() => {
        if (!state.active) return;
        channel.publish('typing-start', { user_id: userId });
        state.lastStart = Date.now();
      }, 3000);
    }
    return;
  }

  if (mode === 'blur') {
    clearStop();
    state.stopTimer = setTimeout(sendStop, 350);
    return;
  }

  sendStop();
}

export function clearTypingState(conversationId) {
  const state = typingState.get(conversationId);
  if (!state) return;
  if (state.refreshTimer) clearInterval(state.refreshTimer);
  if (state.stopTimer) clearTimeout(state.stopTimer);
  typingState.delete(conversationId);
}
