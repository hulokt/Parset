// Ably event payloads → immutable inbox/detail patches (keeps React updates predictable).
/** Pure helpers for patching chat state from Ably payloads. */

export function patchConversationMemberCount(conversations, conversationId, memberCount) {
  return conversations.map((c) =>
    c.id === conversationId ? { ...c, member_count: memberCount } : c,
  );
}

export function applyMemberAddedToDetail(activeDetail, data) {
  if (!activeDetail || activeDetail.conversation?.id !== data.conversation_id) {
    return activeDetail;
  }
  const members = [...(activeDetail.members ?? [])];
  const member = data.member;
  if (member && !members.some((m) => m.user_id === member.user_id)) {
    members.push({
      user_id: member.user_id,
      role: member.role ?? 'member',
      status: member.status ?? 'active',
      joined_at: member.joined_at,
    });
  }
  return {
    ...activeDetail,
    members,
    conversation: {
      ...activeDetail.conversation,
      member_count: data.member_count,
    },
  };
}

export function patchInboxLastMessage(conversations, conversationId, message, activeConvId) {
  return conversations.map((c) => {
    if (c.id !== conversationId) return c;
    const isActive = conversationId === activeConvId;
    return {
      ...c,
      updated_at: message.created_at ?? c.updated_at,
      last_message: {
        body: message.body,
        sender_id: message.sender_id,
        created_at: message.created_at,
        deleted_at: message.deleted_at,
      },
      unread_count: isActive ? (c.unread_count ?? 0) : (c.unread_count ?? 0) + 1,
    };
  });
}

export function filterPendingRequests(directRequests, requestId) {
  return directRequests.filter((r) => r.id !== requestId);
}

export function addDirectConversation(conversations, conversation) {
  if (!conversation?.id) return conversations;
  const filtered = conversations.filter((c) => c.id !== conversation.id);
  return [conversation, ...filtered];
}

export function upsertContact(contacts, contact) {
  if (!contact?.user_id) return contacts;
  const filtered = contacts.filter((c) => c.user_id !== contact.user_id);
  return [contact, ...filtered];
}

export function applyDeliveryReceipts(receipts, peerId) {
  const map = {};
  for (const r of receipts ?? []) {
    if (r.user_id === peerId && r.delivered_at) {
      map[r.message_id] = r.delivered_at;
    }
  }
  return map;
}

export function mergeDeliveryMaps(prev, incoming) {
  return { ...prev, ...incoming };
}
