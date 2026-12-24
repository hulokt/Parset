// Chat edge-function wrapper — dedupes identical in-flight requests.
import { supabase } from '../supabaseClient';

const inFlight = new Map();

async function parseFunctionError(error, data) {
  if (/^Unknown action/.test(data?.error)) return 'This is not available yet.';
  if (data?.error) return String(data.error);
  if (!error) return 'Request failed';
  if (error.context && typeof error.context.json === 'function') {
    try {
      const body = await error.context.json();
      if (/^Unknown action/.test(body?.error)) return 'This is not available yet.';
      if (body?.error) return String(body.error);
    } catch {
      /* ignore */
    }
  }
  const msg = error.message || 'Request failed';
  if (msg === 'Failed to fetch' || /failed to send a request/i.test(msg)) {
    return 'Network error. Check connection and CORS (LAN dev must use port 5173 or 5174).';
  }
  return msg;
}

/**
 * Single chat API entry — action + payload.
 */
export async function chatApi(action, payload = {}) {
  const key = `${action}:${JSON.stringify(payload)}`;
  if (inFlight.has(key)) return inFlight.get(key);

  const promise = (async () => {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw new Error(sessionError.message);
    const token = sessionData?.session?.access_token;
    if (!token) throw new Error('You must be signed in to use chat.');

    const { data, error } = await supabase.functions.invoke('chat-api', {
      body: { action, payload },
      headers: { Authorization: `Bearer ${token}` },
    });

    if (error) throw new Error(await parseFunctionError(error, data));
    if (data?.error) throw new Error(String(data.error));
    return data ?? {};
  })().finally(() => {
    inFlight.delete(key);
  });

  inFlight.set(key, promise);
  return promise;
}

export function fetchAblyToken() {
  return supabase.auth.getSession().then(({ data: sessionData, error }) => {
    if (error) throw error;
    const token = sessionData?.session?.access_token;
    if (!token) throw new Error('Not signed in');
    return supabase.functions.invoke('ably-token', {
      body: {},
      headers: { Authorization: `Bearer ${token}` },
    });
  }).then(async ({ data, error }) => {
    if (error) throw new Error(await parseFunctionError(error, data));
    if (data?.error) throw new Error(data.error);
    return data?.tokenRequest;
  });
}

export const chatFetchBootstrap = () => chatApi('fetchBootstrap');
export const chatFetchInbox = () => chatApi('fetchInbox');
export const chatFetchRequests = () => chatApi('fetchRequests');
export const chatFetchConversation = (conversationId) =>
  chatApi('fetchConversation', { conversation_id: conversationId });
export const chatFetchMessagesDelta = (conversationId, afterCreatedAt) =>
  chatApi('fetchMessagesDelta', {
    conversation_id: conversationId,
    ...(afterCreatedAt ? { after_created_at: afterCreatedAt } : {}),
  });
export const chatMarkMessageDelivered = (conversationId, messageId) =>
  chatApi('markMessageDelivered', { conversation_id: conversationId, message_id: messageId });
export const chatCreateAttachmentUpload = (payload) =>
  chatApi('createAttachmentUpload', payload);
export const chatGetAttachmentSignedUrl = (conversationId, storagePath) =>
  chatApi('getAttachmentSignedUrl', { conversation_id: conversationId, storage_path: storagePath });
export const chatFetchContactsForGroupInvite = (conversationId) =>
  chatApi('fetchContactsForGroupInvite', { conversation_id: conversationId });
/** `target` is an exact username or email. The reply never says whether the account exists. */
export const chatRequestContact = (target, message) =>
  chatApi('requestContact', { target, message });
export const chatCancelContact = (id) => chatApi('cancelContact', { id });
export const chatMuteConversation = (conversationId, muted) =>
  chatApi('muteConversation', { conversation_id: conversationId, muted });
export const chatRespondDirectRequest = (requestId, action) =>
  chatApi('respondDirectRequest', { request_id: requestId, action });
export const chatCreateGroup = (payload) => chatApi('createGroup', payload);
export const chatInviteToGroup = (conversationId, invitedUserId, message) =>
  chatApi('inviteToGroup', {
    conversation_id: conversationId,
    invited_user_id: invitedUserId,
    message,
  });
export const chatRespondGroupInvite = (inviteId, action) =>
  chatApi('respondGroupInvite', { invite_id: inviteId, action });
export const chatSendMessage = (conversationId, body, clientId, attachments = []) =>
  chatApi('sendMessage', {
    conversation_id: conversationId,
    body,
    client_id: clientId,
    ...(attachments.length ? { attachments } : {}),
  });
export const chatEditMessage = (messageId, body) =>
  chatApi('editMessage', { message_id: messageId, body });
export const chatDeleteMessage = (messageId) =>
  chatApi('deleteMessage', { message_id: messageId });
export const chatMarkRead = (conversationId) =>
  chatApi('markRead', { conversation_id: conversationId });
export const chatDeleteDirectChat = (conversationId) =>
  chatApi('deleteDirectChat', { conversation_id: conversationId });
export const chatLeaveGroup = (conversationId) =>
  chatApi('leaveGroup', { conversation_id: conversationId });
export const chatBlockUser = (blockedId) =>
  chatApi('blockUser', { blocked_id: blockedId });
export const chatUpdateGroup = (conversationId, payload) =>
  chatApi('updateGroup', { conversation_id: conversationId, ...payload });
export const chatRemoveMember = (conversationId, userId) =>
  chatApi('removeMember', { conversation_id: conversationId, user_id: userId });
export const chatPromoteMember = (conversationId, userId) =>
  chatApi('promoteMember', { conversation_id: conversationId, user_id: userId });
export const chatDemoteMember = (conversationId, userId) =>
  chatApi('demoteMember', { conversation_id: conversationId, user_id: userId });
export const chatArchiveGroup = (conversationId) =>
  chatApi('archiveGroup', { conversation_id: conversationId });
export const chatFetchSettings = () => chatApi('fetchSettings');
export const chatUpdateSettings = (payload) => chatApi('updateSettings', payload);
export const chatUnblockUser = (blockedId) =>
  chatApi('unblockUser', { blocked_id: blockedId });
