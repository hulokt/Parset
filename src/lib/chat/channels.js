// Ably channel name builders — must match server capability grants.
export function userNotificationChannel(userId) {
  return `chat:user:${userId}:notifications`;
}

export function conversationMessagesChannel(conversationId) {
  return `chat:conversation:${conversationId}:messages`;
}

export function conversationTypingChannel(conversationId) {
  return `chat:conversation:${conversationId}:typing`;
}

export function conversationPresenceChannel(conversationId) {
  return `chat:conversation:${conversationId}:presence`;
}
