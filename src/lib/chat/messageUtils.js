// Optimistic message list helpers — match server rows by id or client_id.
const ONE_HOUR_MS = 60 * 60 * 1000;

export function canModifyMessage(message) {
  if (!message || message.deleted_at) return false;
  const age = Date.now() - new Date(message.created_at).getTime();
  return age <= ONE_HOUR_MS;
}

export function upsertMessage(list, message) {
  if (!message) return list;
  const byId = list.findIndex((m) => m.id && message.id && m.id === message.id);
  if (byId >= 0) {
    const next = [...list];
    next[byId] = { ...next[byId], ...message };
    return next;
  }
  if (message.client_id) {
    // Replace optimistic temp row when the server assigns a real message id.
    const byClient = list.findIndex(
      (m) => m.client_id === message.client_id || m.id === `temp-${message.client_id}`,
    );
    if (byClient >= 0) {
      const next = [...list];
      next[byClient] = { ...next[byClient], ...message };
      return next;
    }
  }
  return [...list, message];
}

export function patchMessage(list, messageId, patch) {
  return list.map((m) => (m.id === messageId ? { ...m, ...patch } : m));
}
