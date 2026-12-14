// In-memory conversation cache tuning — stale window and attachment size limits.
export const CONV_STALE_MS = 60_000;
export const MARK_READ_MIN_MS = 10_000;
export const MAX_ATTACHMENTS_PER_MESSAGE = 4;
export const MAX_SINGLE_ATTACHMENT_BYTES = 100 * 1024;
export const MAX_TOTAL_ATTACHMENT_BYTES = MAX_ATTACHMENTS_PER_MESSAGE * MAX_SINGLE_ATTACHMENT_BYTES;

export function getLatestMessage(messages) {
  if (!messages?.length) return null;
  return messages[messages.length - 1];
}

export function needsMarkRead(messages, userId, lastReadAt) {
  const latest = getLatestMessage(messages);
  if (!latest || latest.sender_id === userId) return false;
  if (!lastReadAt) return true;
  return new Date(latest.created_at).getTime() > new Date(lastReadAt).getTime();
}

export function shouldFetchDelta(cacheEntry, now = Date.now()) {
  if (!cacheEntry?.lastFetchedAt) return true;
  if (cacheEntry.needsDelta) return true;
  return now - cacheEntry.lastFetchedAt >= CONV_STALE_MS;
}

export function canSkipNetworkOnReopen(cacheEntry, now = Date.now()) {
  if (!cacheEntry?.lastFetchedAt || !cacheEntry.messages) return false;
  if (cacheEntry.needsDelta) return false;
  return now - cacheEntry.lastFetchedAt < CONV_STALE_MS
    && now - (cacheEntry.lastDeltaCheckedAt ?? 0) < CONV_STALE_MS;
}

export function buildCacheEntry(detail, messages, overrides = {}) {
  const latest = getLatestMessage(messages);
  return {
    ...detail,
    messages: messages ?? [],
    lastFetchedAt: overrides.lastFetchedAt ?? Date.now(),
    lastDeltaCheckedAt: overrides.lastDeltaCheckedAt ?? 0,
    latestMessageCreatedAt: latest?.created_at ?? null,
    myLastReadAt: overrides.myLastReadAt
      ?? detail?.my_membership?.last_read_at
      ?? null,
    needsDelta: overrides.needsDelta ?? false,
  };
}

export function patchCacheMessages(cacheEntry, messages, extra = {}) {
  const latest = getLatestMessage(messages);
  return {
    ...cacheEntry,
    ...extra,
    messages,
    latestMessageCreatedAt: latest?.created_at ?? cacheEntry?.latestMessageCreatedAt ?? null,
  };
}
