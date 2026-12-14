/**
 * Chat action handlers invoked by chat-api's dispatchChatAction switch.
 * Each action checks membership / blocks before writing via the admin client.
 */
import { type SupabaseClient, type User } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import {
  CHAT_MAX_GROUP_MEMBERS,
  CHAT_MAX_MESSAGE_LENGTH,
  CHAT_REQUEST_MESSAGE_MAX_LENGTH,
  GROUP_DESC_MAX,
  GROUP_INVITE_MSG_MAX,
  GROUP_NAME_MAX,
  MESSAGE_EDIT_WINDOW_MS,
  type AuthContext,
  enrichUserProfiles,
  getChatUserSettings,
  getMemberRole,
  getMemberUserIds,
  groupAvatarPublicUrl,
  isActiveMember,
  isBlockedEitherWay,
  isGroupAdmin,
  notifyConversation,
  notifyUser,
  profileDisplayLabel,
  profilesToJson,
  publishAblyEvent,
  searchAuthUserIds,
  searchProfileUserIds,
  trimText,
  conversationMessagesChannel,
} from "./chat.ts";

type Ctx = AuthContext;

async function countActiveMembers(
  admin: SupabaseClient,
  conversationIds: string[],
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  if (!conversationIds.length) return counts;
  const { data } = await admin
    .from("chat_conversation_members")
    .select("conversation_id")
    .in("conversation_id", conversationIds)
    .eq("status", "active");
  for (const row of data ?? []) {
    const cid = row.conversation_id as string;
    counts[cid] = (counts[cid] ?? 0) + 1;
  }
  return counts;
}

export async function actionFetchInbox(ctx: Ctx) {
  const { user, admin } = ctx;
  const { data: memberships } = await admin
    .from("chat_conversation_members")
    .select("conversation_id, last_read_at, role, status")
    .eq("user_id", user.id)
    .eq("status", "active");

  const convIds = (memberships ?? []).map((m) => m.conversation_id as string);
  if (!convIds.length) {
    return { conversations: [], profiles: {} };
  }

  const { data: convRows } = await admin
    .from("chat_conversations")
    .select("*")
    .in("id", convIds)
    .eq("is_archived", false);

  const { data: allMembers } = await admin
    .from("chat_conversation_members")
    .select("conversation_id, user_id, role, status, joined_at")
    .in("conversation_id", convIds)
    .eq("status", "active");

  const profileIds = new Set<string>([user.id]);
  for (const m of allMembers ?? []) profileIds.add(m.user_id as string);

  const inbox = [];
  for (const conv of convRows ?? []) {
    const cid = conv.id as string;
    const membership = memberships?.find((m) => m.conversation_id === cid);
    const members = (allMembers ?? []).filter((m) => m.conversation_id === cid);

    const { data: lastMsgs } = await admin
      .from("chat_messages")
      .select("id, body, sender_id, created_at, deleted_at, edited_at")
      .eq("conversation_id", cid)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1);

    const lastMessage = lastMsgs?.[0] ?? null;
    if (lastMessage?.sender_id) profileIds.add(lastMessage.sender_id as string);

    let unreadQ = admin
      .from("chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("conversation_id", cid)
      .neq("sender_id", user.id);
    if (membership?.last_read_at) {
      unreadQ = unreadQ.gt("created_at", membership.last_read_at as string);
    }
    const { count } = await unreadQ;

    inbox.push({
      ...conv,
      avatar_url: conv.type === "group"
        ? groupAvatarPublicUrl((conv.avatar_url as string | null) ?? null)
        : conv.avatar_url,
      membership,
      members,
      member_count: members.length,
      last_message: lastMessage,
      unread_count: count ?? 0,
    });
  }

  inbox.sort((a, b) => {
    const ta = (a.last_message?.created_at ?? a.updated_at) as string;
    const tb = (b.last_message?.created_at ?? b.updated_at) as string;
    return new Date(tb).getTime() - new Date(ta).getTime();
  });

  const profiles = profilesToJson(await enrichUserProfiles(admin, [...profileIds]));
  return { conversations: inbox, profiles };
}

export async function actionFetchRequests(ctx: Ctx) {
  const { user, admin } = ctx;
  const [{ data: direct }, { data: invites }] = await Promise.all([
    admin
      .from("chat_direct_requests")
      .select("*")
      .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("chat_group_invites")
      .select("*")
      .or(`invited_user_id.eq.${user.id},invited_by.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const convIds = [...new Set((invites ?? []).map((i) => i.conversation_id as string))];
  const { data: groups } = convIds.length
    ? await admin.from("chat_conversations").select("id, name, description, max_members").in("id", convIds)
    : { data: [] };
  const groupMap = Object.fromEntries((groups ?? []).map((g) => [g.id, g]));
  const memberCounts = await countActiveMembers(admin, convIds);

  const profileIds = new Set<string>([user.id]);
  for (const r of direct ?? []) {
    profileIds.add(r.sender_id as string);
    profileIds.add(r.recipient_id as string);
  }
  for (const i of invites ?? []) {
    profileIds.add(i.invited_by as string);
    profileIds.add(i.invited_user_id as string);
  }

  const rawProfiles = await enrichUserProfiles(admin, [...profileIds]);
  const profiles = profilesToJson(rawProfiles);

  const enrichedDirect = (direct ?? []).map((r) => {
    const sender = rawProfiles[r.sender_id as string];
    const recipient = rawProfiles[r.recipient_id as string];
    return {
      ...r,
      sender_name: profileDisplayLabel(sender),
      sender_email: sender?.email ?? null,
      recipient_name: profileDisplayLabel(recipient),
      recipient_email: recipient?.email ?? null,
    };
  });

  const enrichedInvites = (invites ?? []).map((inv) => {
    const inviter = rawProfiles[inv.invited_by as string];
    const g = groupMap[inv.conversation_id as string];
    return {
      ...inv,
      group: g ?? null,
      group_name: g?.name ?? null,
      member_count: memberCounts[inv.conversation_id as string] ?? 0,
      inviter_name: profileDisplayLabel(inviter),
      inviter_email: inviter?.email ?? null,
    };
  });

  return {
    direct_requests: enrichedDirect,
    group_invites: enrichedInvites,
    profiles,
  };
}

export async function actionFetchSettings(ctx: Ctx) {
  const { user, admin } = ctx;
  const settings = await getChatUserSettings(admin, user.id);
  const { data: blockedRows } = await admin
    .from("chat_blocked_users")
    .select("*")
    .eq("blocker_id", user.id);
  const blockedIds = (blockedRows ?? []).map((b) => b.blocked_id as string);
  const profiles = profilesToJson(
    await enrichUserProfiles(admin, [...blockedIds, user.id]),
  );
  return { settings: { user_id: user.id, ...settings }, blocked: blockedRows ?? [], profiles };
}

export async function actionFetchBootstrap(ctx: Ctx) {
  const { user } = ctx;
  const [inbox, requests, settings] = await Promise.all([
    actionFetchInbox(ctx),
    actionFetchRequests(ctx),
    actionFetchSettings(ctx),
  ]);
  const profiles = {
    ...inbox.profiles,
    ...requests.profiles,
    ...settings.profiles,
  };
  const contacts = (inbox.conversations ?? [])
    .filter((c) => c.type === "direct")
    .map((c) => {
      const peerId = (c.members ?? []).find((m) => m.user_id !== user.id)?.user_id as string | undefined;
      if (!peerId) return null;
      const p = profiles[peerId];
      return {
        user_id: peerId,
        conversation_id: c.id as string,
        label: p?.label ?? peerId,
        email: p?.email ?? null,
        display_name: p?.display_name ?? null,
        avatar_url: p?.avatar_url ?? null,
      };
    })
    .filter(Boolean);

  return {
    conversations: inbox.conversations,
    contacts,
    direct_requests: requests.direct_requests,
    group_invites: requests.group_invites,
    settings: settings.settings,
    blocked: settings.blocked,
    profiles,
  };
}

export async function actionFetchConversation(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  if (!conversationId) throw new Error("conversation_id required");
  if (!(await isActiveMember(admin, conversationId, user.id))) {
    throw new Error("Forbidden");
  }

  const { data: conversation } = await admin
    .from("chat_conversations")
    .select("*")
    .eq("id", conversationId)
    .maybeSingle();

  const { data: members } = await admin
    .from("chat_conversation_members")
    .select("*")
    .eq("conversation_id", conversationId)
    .in("status", ["active", "invited"]);

  const { data: messages } = await admin
    .from("chat_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(150);

  const { data: pendingInvites } = await admin
    .from("chat_group_invites")
    .select("*")
    .eq("conversation_id", conversationId)
    .eq("status", "pending");

  const profileIds = new Set<string>([user.id]);
  for (const m of members ?? []) profileIds.add(m.user_id as string);
  for (const msg of messages ?? []) profileIds.add(msg.sender_id as string);
  for (const inv of pendingInvites ?? []) {
    profileIds.add(inv.invited_user_id as string);
    profileIds.add(inv.invited_by as string);
  }

  const rawProfiles = await enrichUserProfiles(admin, [...profileIds]);
  const profiles = profilesToJson(rawProfiles);
  const messagesWithSender = (messages ?? []).map((m) => {
    const s = rawProfiles[m.sender_id as string];
    return {
      ...m,
      attachments: m.attachments ?? [],
      sender_name: profileDisplayLabel(s),
      sender_email: s?.email ?? null,
    };
  });

  const myMembership = (members ?? []).find((m) => m.user_id === user.id);
  const peerId = conversation?.type === "direct"
    ? (members ?? []).find((m) => m.user_id !== user.id && m.status === "active")?.user_id
    : null;
  const peerProfile = peerId ? rawProfiles[peerId as string] : null;
  const peerSettings = peerId ? await getChatUserSettings(admin, peerId as string) : null;
  const peerMembership = peerId
    ? (members ?? []).find((m) => m.user_id === peerId && m.status === "active")
    : null;

  let block_status: "none" | "you_blocked" | "blocked_you" = "none";
  if (peerId) {
    const { data: iBlocked } = await admin.from("chat_blocked_users").select("id")
      .eq("blocker_id", user.id).eq("blocked_id", peerId as string).maybeSingle();
    if (iBlocked) {
      block_status = "you_blocked";
    } else {
      const { data: theyBlocked } = await admin.from("chat_blocked_users").select("id")
        .eq("blocker_id", peerId as string).eq("blocked_id", user.id).maybeSingle();
      if (theyBlocked) block_status = "blocked_you";
    }
  }

  const ownMessageIds = (messages ?? [])
    .filter((m) => m.sender_id === user.id)
    .map((m) => m.id as string);
  let delivery_receipts: Array<{ message_id: string; user_id: string; delivered_at: string | null }> = [];
  if (ownMessageIds.length) {
    const { data: receipts } = await admin.from("chat_message_receipts")
      .select("message_id, user_id, delivered_at")
      .in("message_id", ownMessageIds);
    delivery_receipts = (receipts ?? []) as typeof delivery_receipts;
  }

  return {
    conversation: conversation
      ? {
        ...conversation,
        avatar_url: conversation.type === "group"
          ? groupAvatarPublicUrl((conversation.avatar_url as string | null) ?? null)
          : conversation.avatar_url,
      }
      : null,
    members: members ?? [],
    messages: messagesWithSender,
    pending_invites: pendingInvites ?? [],
    my_membership: myMembership,
    profiles,
    peer_id: peerId,
    peer_label: peerProfile ? profileDisplayLabel(peerProfile) : null,
    peer_email: peerProfile?.email ?? null,
    peer_show_online: peerSettings?.show_online_status ?? true,
    peer_last_read_at: peerMembership?.last_read_at ?? null,
    block_status,
    delivery_receipts,
    fetched_at: new Date().toISOString(),
  };
}

export async function actionDeleteDirectChat(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  if (!conversationId) throw new Error("conversation_id required");

  const { data: conv } = await admin.from("chat_conversations")
    .select("type").eq("id", conversationId).maybeSingle();
  if (!conv || conv.type !== "direct") throw new Error("Only direct chats can be deleted");

  const membership = await getMemberRole(admin, conversationId, user.id);
  if (!membership || membership.status !== "active") throw new Error("Forbidden");

  await admin.from("chat_conversation_members")
    .update({ status: "left", updated_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id);

  return { status: "deleted", conversation_id: conversationId };
}

async function groupInviteStatus(
  admin: SupabaseClient,
  me: string,
  other: string,
  groupId: string,
): Promise<string> {
  if (other === me) return "self";
  const { data: iBlocked } = await admin.from("chat_blocked_users").select("id")
    .eq("blocker_id", me).eq("blocked_id", other).maybeSingle();
  if (iBlocked) return "you_blocked";
  const { data: theyBlocked } = await admin.from("chat_blocked_users").select("id")
    .eq("blocker_id", other).eq("blocked_id", me).maybeSingle();
  if (theyBlocked) return "blocked_you";

  const { data: member } = await admin.from("chat_conversation_members").select("id")
    .eq("conversation_id", groupId).eq("user_id", other).eq("status", "active").maybeSingle();
  if (member) return "already_member";

  const { data: invite } = await admin.from("chat_group_invites").select("id")
    .eq("conversation_id", groupId).eq("invited_user_id", other).eq("status", "pending").maybeSingle();
  if (invite) return "invite_pending";

  return "can_invite";
}

async function getDirectConversationId(
  admin: SupabaseClient,
  me: string,
  other: string,
): Promise<string | null> {
  const { data: myConvs } = await admin.from("chat_conversation_members").select("conversation_id")
    .eq("user_id", me).eq("status", "active");
  const myIds = (myConvs ?? []).map((r) => r.conversation_id as string);
  if (!myIds.length) return null;

  const { data: shared } = await admin.from("chat_conversation_members").select("conversation_id")
    .eq("user_id", other).eq("status", "active").in("conversation_id", myIds);

  for (const row of shared ?? []) {
    const { data: conv } = await admin.from("chat_conversations").select("type")
      .eq("id", row.conversation_id as string).maybeSingle();
    if (conv?.type === "direct") return row.conversation_id as string;
  }
  return null;
}

async function resolveSearchTargets(
  admin: SupabaseClient,
  userId: string,
  query: string,
  limit = 25,
): Promise<string[]> {
  const [profileIds, authIds] = await Promise.all([
    searchProfileUserIds(admin, query, userId, limit),
    searchAuthUserIds(admin, query, userId, limit),
  ]);

  const merged = [...new Set([...profileIds, ...authIds])];
  return merged.slice(0, limit);
}

export async function actionSearchUsers(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const query = trimText(payload.query);
  const groupId = trimText(payload.conversation_id) || undefined;

  if (!query || query.length < 2) throw new Error("Enter at least 2 characters to search");
  const isEmail = query.includes("@");

  const targetIds = await resolveSearchTargets(admin, user.id, query, 25);
  if (!targetIds.length) return { users: [], status: "not_found" };

  const { data: settingsRows } = await admin
    .from("chat_user_settings")
    .select("user_id, allow_name_search, allow_email_search, allow_direct_requests")
    .in("user_id", targetIds);

  const settingsMap = new Map<string, {
    allow_name_search: boolean;
    allow_email_search: boolean;
    allow_direct_requests: boolean;
  }>();
  for (const row of settingsRows ?? []) {
    settingsMap.set(row.user_id as string, {
      allow_name_search: row.allow_name_search ?? true,
      allow_email_search: row.allow_email_search ?? true,
      allow_direct_requests: row.allow_direct_requests ?? true,
    });
  }

  const visibleIds = targetIds.filter((id) => {
    const s = settingsMap.get(id) ?? {
      allow_name_search: true,
      allow_email_search: true,
      allow_direct_requests: true,
    };
    if (isEmail) return s.allow_email_search;
    return s.allow_name_search;
  });

  if (!visibleIds.length) return { users: [], status: "not_found" };

  const profiles = await enrichUserProfiles(admin, visibleIds);
  const users = [];

  for (const targetId of visibleIds) {
    const profile = profiles[targetId];
    if (!profile) continue;

    let relStatus: string;
    if (groupId) {
      relStatus = await groupInviteStatus(admin, user.id, targetId, groupId);
    } else {
      relStatus = await dmSearchStatus(admin, user.id, targetId);
    }

    const targetSettings = settingsMap.get(targetId) ?? {
      allow_name_search: true,
      allow_email_search: true,
      allow_direct_requests: true,
    };
    const finalStatus = !groupId && relStatus === "available" && !targetSettings.allow_direct_requests
      ? "requests_disabled"
      : relStatus;

    const conversation_id = !groupId && finalStatus === "connected"
      ? await getDirectConversationId(admin, user.id, targetId)
      : null;

    users.push({
      ...profile,
      label: profileDisplayLabel(profile),
      status: finalStatus,
      conversation_id,
    });
  }

  return {
    users,
    status: users.length ? "found" : "not_found",
  };
}

async function dmSearchStatus(admin: SupabaseClient, me: string, other: string): Promise<string> {
  if (other === me) return "self";
  if (await isBlockedEitherWay(admin, me, other)) {
    const { data: iBlocked } = await admin.from("chat_blocked_users").select("id")
      .eq("blocker_id", me).eq("blocked_id", other).maybeSingle();
    if (iBlocked) return "you_blocked";
    return "blocked_you";
  }
  const { data: pendingReq } = await admin.from("chat_direct_requests").select("id, sender_id")
    .eq("status", "pending")
    .or(`and(sender_id.eq.${me},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${me})`)
    .maybeSingle();
  if (pendingReq) return pendingReq.sender_id === me ? "request_sent" : "request_received";

  const { data: myConvs } = await admin.from("chat_conversation_members").select("conversation_id")
    .eq("user_id", me).eq("status", "active");
  const myIds = (myConvs ?? []).map((r) => r.conversation_id as string);
  if (!myIds.length) return "available";

  const { data: shared } = await admin.from("chat_conversation_members").select("conversation_id")
    .eq("user_id", other).eq("status", "active").in("conversation_id", myIds);

  for (const row of shared ?? []) {
    const { data: conv } = await admin.from("chat_conversations").select("type")
      .eq("id", row.conversation_id as string).maybeSingle();
    if (conv?.type === "direct") return "connected";
  }
  return "available";
}

export async function actionFetchContactsForGroupInvite(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const groupId = trimText(payload.conversation_id);
  if (!groupId) throw new Error("conversation_id required");

  const { data: myMemberships } = await admin.from("chat_conversation_members").select("conversation_id")
    .eq("user_id", user.id).eq("status", "active");
  const myConvIds = (myMemberships ?? []).map((m) => m.conversation_id as string);
  if (!myConvIds.length) return { contacts: [], profiles: {} };

  const { data: directConvs } = await admin.from("chat_conversations").select("id")
    .in("id", myConvIds).eq("type", "direct");
  const directIds = (directConvs ?? []).map((c) => c.id as string);
  if (!directIds.length) return { contacts: [], profiles: {} };

  const { data: peers } = await admin.from("chat_conversation_members").select("user_id, conversation_id")
    .in("conversation_id", directIds).eq("status", "active").neq("user_id", user.id);

  const contactIds = [...new Set((peers ?? []).map((p) => p.user_id as string))];
  const profiles = await enrichUserProfiles(admin, contactIds);
  const contacts = await Promise.all(
    contactIds.map(async (id) => ({
      user_id: id,
      ...profiles[id],
      label: profileDisplayLabel(profiles[id]),
      status: await groupInviteStatus(admin, user.id, id, groupId),
    })),
  );

  return { contacts, profiles: profilesToJson(profiles) };
}

export async function actionSendMessage(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  const text = payload.body != null ? trimText(payload.body) : "";
  const clientId = trimText(payload.client_id) || null;
  const rawAttachments = Array.isArray(payload.attachments) ? payload.attachments : [];
  const attachments: Array<Record<string, unknown>> = [];

  if (!conversationId) throw new Error("conversation_id is required");
  if ((!text || !/\S/.test(text)) && !rawAttachments.length) {
    throw new Error("Message cannot be empty");
  }
  if (text.length > CHAT_MAX_MESSAGE_LENGTH()) throw new Error("Message too long");
  if (!(await isActiveMember(admin, conversationId, user.id))) throw new Error("Forbidden");

  for (const raw of rawAttachments.slice(0, 5)) {
    if (!raw || typeof raw !== "object") continue;
    const att = raw as Record<string, unknown>;
    const storagePath = trimText(att.storage_path);
    const mimeType = trimText(att.mime_type).toLowerCase();
    const filename = sanitizeFilename(trimText(att.filename) || "file");
    const sizeBytes = Number(att.size_bytes);
    if (!storagePath.startsWith(`${conversationId}/${user.id}/`)) throw new Error("Invalid attachment path");
    if (!ATTACHMENT_MIMES.has(mimeType)) throw new Error("Invalid attachment type");
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > ATTACHMENT_MAX_BYTES) {
      throw new Error("Attachment must be under 100 KB");
    }
    attachments.push({
      type: mimeType.startsWith("image/") ? "image" : "file",
      storage_path: storagePath,
      filename,
      mime_type: mimeType,
      size_bytes: Number.isFinite(sizeBytes) ? sizeBytes : null,
      width: typeof att.width === "number" ? att.width : null,
      height: typeof att.height === "number" ? att.height : null,
      thumbnail_path: trimText(att.thumbnail_path) || null,
      created_at: new Date().toISOString(),
    });
  }

  const memberIds = await getMemberUserIds(admin, conversationId);
  for (const mid of memberIds) {
    if (mid !== user.id && await isBlockedEitherWay(admin, user.id, mid)) {
      throw new Error("Cannot send message");
    }
  }

  const messageType = attachments.length && text ? "mixed" : attachments.length ? "attachment" : "text";
  const { data: message, error } = await admin.from("chat_messages").insert({
    conversation_id: conversationId,
    sender_id: user.id,
    body: text || "",
    message_type: messageType,
    attachments,
  }).select("*").single();

  if (error || !message) throw new Error("Failed to send message");

  await admin.from("chat_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);

  const sender = (await enrichUserProfiles(admin, [user.id]))[user.id];
  const enriched = {
    ...message,
    attachments: message.attachments ?? attachments,
    client_id: clientId,
    sender_name: profileDisplayLabel(sender),
    sender_email: sender?.email ?? null,
  };

  const eventPayload = {
    conversation_id: conversationId,
    message_id: message.id,
    sender_id: user.id,
    created_at: message.created_at,
    client_id: clientId,
    message: {
      id: message.id,
      conversation_id: conversationId,
      sender_id: user.id,
      body: message.body,
      attachments: enriched.attachments,
      message_type: message.message_type,
      created_at: message.created_at,
      edited_at: message.edited_at,
      deleted_at: message.deleted_at,
      client_id: clientId,
      sender_name: enriched.sender_name,
      sender_email: enriched.sender_email,
    },
  };
  await notifyConversation(conversationId, "new-message", eventPayload);
  for (const mid of memberIds) {
    if (mid !== user.id) await notifyUser(mid, "new-message", eventPayload);
  }

  return { message: enriched };
}

export async function actionEditMessage(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const messageId = trimText(payload.message_id);
  const text = trimText(payload.body);
  if (!messageId || !text) throw new Error("message_id and body required");

  const { data: msg } = await admin.from("chat_messages").select("*").eq("id", messageId).maybeSingle();
  if (!msg || msg.sender_id !== user.id) throw new Error("Forbidden");
  if (msg.deleted_at) throw new Error("Message is deleted");
  const age = Date.now() - new Date(msg.created_at as string).getTime();
  if (age > MESSAGE_EDIT_WINDOW_MS) throw new Error("Edit window expired");

  const { data: updated, error } = await admin.from("chat_messages")
    .update({ body: text, edited_at: new Date().toISOString() })
    .eq("id", messageId).select("*").single();
  if (error || !updated) throw new Error("Failed to edit message");

  const editedPayload = {
    conversation_id: msg.conversation_id,
    message_id: messageId,
    body: updated.body,
    edited_at: updated.edited_at,
    message: updated,
  };
  await publishAblyEvent(
    conversationMessagesChannel(msg.conversation_id as string),
    "message-edited",
    editedPayload,
  );

  return { message: updated };
}

export async function actionDeleteMessage(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const messageId = trimText(payload.message_id);
  if (!messageId) throw new Error("message_id required");

  const { data: msg } = await admin.from("chat_messages").select("*").eq("id", messageId).maybeSingle();
  if (!msg || msg.sender_id !== user.id) throw new Error("Forbidden");
  const age = Date.now() - new Date(msg.created_at as string).getTime();
  if (age > MESSAGE_EDIT_WINDOW_MS) throw new Error("Delete window expired");

  const now = new Date().toISOString();
  const { data: updated, error } = await admin.from("chat_messages")
    .update({ deleted_at: now }).eq("id", messageId).select("*").single();
  if (error || !updated) throw new Error("Failed to delete message");

  const deletedPayload = {
    conversation_id: msg.conversation_id,
    message_id: messageId,
    deleted_at: updated.deleted_at,
    message: updated,
  };
  await publishAblyEvent(
    conversationMessagesChannel(msg.conversation_id as string),
    "message-deleted",
    deletedPayload,
  );

  return { message: updated };
}

export async function actionRespondGroupInvite(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const inviteId = trimText(payload.invite_id);
  const action = trimText(payload.action);
  if (!inviteId || !action) throw new Error("invite_id and action required");

  const { data: invite } = await admin.from("chat_group_invites").select("*").eq("id", inviteId).maybeSingle();
  if (!invite || invite.status !== "pending") throw new Error("Invite not found");

  const isInvitee = invite.invited_user_id === user.id;
  const isInviter = invite.invited_by === user.id;

  if (action === "cancel") {
    if (!isInviter) throw new Error("Forbidden");
    await admin.from("chat_group_invites")
      .update({ status: "canceled", responded_at: new Date().toISOString() }).eq("id", inviteId);
    return { status: "canceled" };
  }

  if (action === "decline") {
    if (!isInvitee) throw new Error("Forbidden");
    await admin.from("chat_group_invites")
      .update({ status: "declined", responded_at: new Date().toISOString() }).eq("id", inviteId);
    await notifyUser(invite.invited_by as string, "group-invite-updated", { invite_id: inviteId, status: "declined" });
    return { status: "declined" };
  }

  if (action !== "accept" || !isInvitee) throw new Error("Invalid action");

  const conversationId = invite.conversation_id as string;
  const { data: conv } = await admin.from("chat_conversations")
    .select("max_members, is_archived").eq("id", conversationId).maybeSingle();
  if (!conv || conv.is_archived) throw new Error("Group not available");

  const { count } = await admin.from("chat_conversation_members")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId).eq("status", "active");
  if ((count ?? 0) >= Math.min(conv.max_members as number, CHAT_MAX_GROUP_MEMBERS())) {
    throw new Error("Group is full");
  }

  const now = new Date().toISOString();
  await admin.from("chat_conversation_members").upsert({
    conversation_id: conversationId,
    user_id: user.id,
    role: "member",
    status: "active",
    joined_at: now,
  }, { onConflict: "conversation_id,user_id" });

  await admin.from("chat_group_invites")
    .update({ status: "accepted", responded_at: now }).eq("id", inviteId);

  const { count: memberCount } = await admin
    .from("chat_conversation_members")
    .select("id", { count: "exact", head: true })
    .eq("conversation_id", conversationId)
    .eq("status", "active");

  const profiles = await enrichUserProfiles(admin, [user.id]);
  const newMember = profiles[user.id];
  const memberPayload = {
    conversation_id: conversationId,
    new_member_id: user.id,
    new_member_name: profileDisplayLabel(newMember),
    new_member_email: newMember?.email ?? null,
    member_count: memberCount ?? 0,
    accepted_invite_id: inviteId,
    member: {
      user_id: user.id,
      role: "member",
      status: "active",
      joined_at: now,
      label: profileDisplayLabel(newMember),
      email: newMember?.email ?? null,
    },
  };

  await notifyConversation(conversationId, "member-added", memberPayload);

  const activeMemberIds = await getMemberUserIds(admin, conversationId);
  for (const mid of activeMemberIds) {
    if (mid !== user.id) {
      await notifyUser(mid, "member-added", memberPayload);
    }
  }

  return { status: "accepted", conversation_id: conversationId, ...memberPayload };
}

export async function actionBlockUser(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const blockedId = trimText(payload.blocked_id);
  if (!blockedId) throw new Error("blocked_id is required");
  if (blockedId === user.id) throw new Error("Cannot block yourself");

  const { error } = await admin.from("chat_blocked_users").upsert({
    blocker_id: user.id,
    blocked_id: blockedId,
  }, { onConflict: "blocker_id,blocked_id" });
  if (error) throw new Error("Failed to block user");

  const { data: pendingReqs } = await admin.from("chat_direct_requests").select("*")
    .eq("status", "pending")
    .or(`and(sender_id.eq.${user.id},recipient_id.eq.${blockedId}),and(sender_id.eq.${blockedId},recipient_id.eq.${user.id})`);

  await admin.from("chat_direct_requests")
    .update({ status: "canceled", responded_at: new Date().toISOString() })
    .eq("status", "pending")
    .or(`and(sender_id.eq.${user.id},recipient_id.eq.${blockedId}),and(sender_id.eq.${blockedId},recipient_id.eq.${user.id})`);

  for (const req of pendingReqs ?? []) {
    await publishDirectRequestEvent(admin, "direct-request-blocked", req, {
      blocker_id: user.id,
      blocked_id: blockedId,
    });
  }

  return { status: "blocked" };
}

export async function actionMarkRead(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  if (!conversationId) throw new Error("conversation_id required");
  const now = new Date().toISOString();
  await admin.from("chat_conversation_members")
    .update({ last_read_at: now })
    .eq("conversation_id", conversationId)
    .eq("user_id", user.id);

  await notifyConversation(conversationId, "read-updated", {
    conversation_id: conversationId,
    user_id: user.id,
    last_read_at: now,
  });

  await notifyConversation(conversationId, "conversation-read", {
    conversation_id: conversationId,
    user_id: user.id,
    last_read_at: now,
  });

  return { status: "ok", last_read_at: now };
}

const ATTACHMENT_BUCKET = "chat-attachments";
const ATTACHMENT_MIMES = new Set([
  "image/webp", "image/jpeg", "image/png", "text/plain",
]);
const ATTACHMENT_MAX_BYTES = 100 * 1024;

function attachmentSizeLimit(_mime: string): number {
  return ATTACHMENT_MAX_BYTES;
}

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

export async function actionFetchMessagesDelta(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  const afterCreatedAt = trimText(payload.after_created_at);
  const limit = Math.min(Math.max(Number(payload.limit) || 50, 1), 100);
  if (!conversationId) throw new Error("conversation_id required");
  if (!(await isActiveMember(admin, conversationId, user.id))) throw new Error("Forbidden");

  let msgQuery = admin.from("chat_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(limit);
  if (afterCreatedAt) msgQuery = msgQuery.gt("created_at", afterCreatedAt);

  const { data: messages } = await msgQuery;
  const profileIds = new Set<string>([user.id]);
  for (const msg of messages ?? []) profileIds.add(msg.sender_id as string);
  const rawProfiles = await enrichUserProfiles(admin, [...profileIds]);
  const messagesWithSender = (messages ?? []).map((m) => {
    const s = rawProfiles[m.sender_id as string];
    return {
      ...m,
      attachments: m.attachments ?? [],
      sender_name: profileDisplayLabel(s),
      sender_email: s?.email ?? null,
    };
  });

  const { data: members } = await admin.from("chat_conversation_members")
    .select("user_id, last_read_at, status")
    .eq("conversation_id", conversationId)
    .eq("status", "active");
  const peerMembership = (members ?? []).find((m) => m.user_id !== user.id);

  const ownIds = (messages ?? []).filter((m) => m.sender_id === user.id).map((m) => m.id as string);
  let delivery_receipts: Array<{ message_id: string; user_id: string; delivered_at: string | null }> = [];
  if (ownIds.length) {
    const { data: receipts } = await admin.from("chat_message_receipts")
      .select("message_id, user_id, delivered_at")
      .in("message_id", ownIds);
    delivery_receipts = (receipts ?? []) as typeof delivery_receipts;
  }

  return {
    messages: messagesWithSender,
    peer_last_read_at: peerMembership?.last_read_at ?? null,
    delivery_receipts,
  };
}

export async function actionMarkMessageDelivered(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const messageId = trimText(payload.message_id);
  const conversationId = trimText(payload.conversation_id);
  if (!messageId || !conversationId) throw new Error("message_id and conversation_id required");
  if (!(await isActiveMember(admin, conversationId, user.id))) throw new Error("Forbidden");

  const { data: msg } = await admin.from("chat_messages")
    .select("id, sender_id, conversation_id")
    .eq("id", messageId)
    .eq("conversation_id", conversationId)
    .maybeSingle();
  if (!msg || msg.sender_id === user.id) return { status: "skipped" };

  const now = new Date().toISOString();
  await admin.from("chat_message_receipts").upsert({
    message_id: messageId,
    user_id: user.id,
    delivered_at: now,
  }, { onConflict: "message_id,user_id", ignoreDuplicates: false });

  await notifyConversation(conversationId, "message-delivered", {
    conversation_id: conversationId,
    message_id: messageId,
    user_id: user.id,
    delivered_at: now,
  });

  return { status: "ok", delivered_at: now };
}

export async function actionCreateAttachmentUpload(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  const mimeType = trimText(payload.mime_type).toLowerCase();
  const filename = sanitizeFilename(trimText(payload.filename) || "file");
  const sizeBytes = Number(payload.size_bytes);
  if (!conversationId) throw new Error("conversation_id required");
  if (!(await isActiveMember(admin, conversationId, user.id))) throw new Error("Forbidden");
  if (!ATTACHMENT_MIMES.has(mimeType)) throw new Error("File type not allowed");
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) throw new Error("Invalid file size");
  const maxSize = attachmentSizeLimit(mimeType);
  if (sizeBytes > maxSize) throw new Error(`File must be under 100 KB`);

  const uploadId = crypto.randomUUID();
  const storagePath = `${conversationId}/${user.id}/${uploadId}/${filename}`;
  const { data, error } = await admin.storage.from(ATTACHMENT_BUCKET).createSignedUploadUrl(storagePath);
  if (error || !data) throw new Error(error?.message ?? "Failed to create upload URL");

  return {
    storage_path: storagePath,
    token: data.token,
    signed_url: data.signedUrl,
    mime_type: mimeType,
    filename,
  };
}

export async function actionGetAttachmentSignedUrl(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  const storagePath = trimText(payload.storage_path);
  if (!conversationId || !storagePath) throw new Error("conversation_id and storage_path required");
  if (!(await isActiveMember(admin, conversationId, user.id))) throw new Error("Forbidden");
  if (!storagePath.startsWith(`${conversationId}/`)) throw new Error("Invalid storage path");

  const { data, error } = await admin.storage.from(ATTACHMENT_BUCKET)
    .createSignedUrl(storagePath, 3600);
  if (error || !data) throw new Error(error?.message ?? "Failed to sign URL");
  return { signed_url: data.signedUrl, expires_in: 3600 };
}

export async function actionSendDirectRequest(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const recipientId = trimText(payload.recipient_id);
  if (!recipientId) throw new Error("recipient_id is required");
  if (recipientId === user.id) throw new Error("Cannot message yourself");
  let message = payload.message != null ? trimText(payload.message) : "";
  if (message.length > CHAT_REQUEST_MESSAGE_MAX_LENGTH()) throw new Error("Message too long");
  if (await isBlockedEitherWay(admin, user.id, recipientId)) {
    throw new Error("User blocked you or cannot be contacted");
  }
  const recipientSettings = await getChatUserSettings(admin, recipientId);
  if (!recipientSettings.allow_direct_requests) throw new Error("User does not allow direct requests");
  const { data: existing } = await admin.from("chat_direct_requests").select("id")
    .eq("sender_id", user.id).eq("recipient_id", recipientId).eq("status", "pending").maybeSingle();
  if (existing) throw new Error("Request already pending");
  const { data: row, error } = await admin.from("chat_direct_requests").insert({
    sender_id: user.id, recipient_id: recipientId, message: message || null, status: "pending",
  }).select("*").single();
  if (error || !row) throw new Error("Failed to send request");
  await notifyUser(recipientId, "request-created", { request: row });
  return { request: row };
}

function buildDirectConversationRow(
  conversationId: string,
  senderId: string,
  recipientId: string,
  now: string,
) {
  return {
    id: conversationId,
    type: "direct",
    members: [
      { user_id: senderId, role: "member", status: "active", joined_at: now },
      { user_id: recipientId, role: "member", status: "active", joined_at: now },
    ],
    member_count: 2,
    last_message: null,
    unread_count: 0,
    updated_at: now,
  };
}

async function publishDirectRequestEvent(
  admin: SupabaseClient,
  eventName: string,
  requestRow: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) {
  const senderId = requestRow.sender_id as string;
  const recipientId = requestRow.recipient_id as string;
  const payload = {
    request_id: requestRow.id,
    sender_id: senderId,
    recipient_id: recipientId,
    ...extra,
  };
  await notifyUser(senderId, eventName, payload);
  if (senderId !== recipientId) {
    await notifyUser(recipientId, eventName, payload);
  }
}

export async function actionRespondDirectRequest(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const requestId = trimText(payload.request_id);
  const act = trimText(payload.action);
  if (!requestId || !act) throw new Error("request_id and action required");
  const { data: requestRow } = await admin.from("chat_direct_requests").select("*").eq("id", requestId).maybeSingle();
  if (!requestRow || requestRow.status !== "pending") throw new Error("Request not found");
  const isRecipient = requestRow.recipient_id === user.id;
  const isSender = requestRow.sender_id === user.id;
  if (act === "cancel") {
    if (!isSender) throw new Error("Forbidden");
    const now = new Date().toISOString();
    await admin.from("chat_direct_requests")
      .update({ status: "canceled", responded_at: now }).eq("id", requestId);
    await publishDirectRequestEvent(admin, "direct-request-canceled", requestRow, {
      status: "canceled",
      responded_at: now,
    });
    return { status: "canceled", request_id: requestId };
  }
  if (act === "decline") {
    if (!isRecipient) throw new Error("Forbidden");
    const now = new Date().toISOString();
    await admin.from("chat_direct_requests")
      .update({ status: "declined", responded_at: now }).eq("id", requestId);
    await publishDirectRequestEvent(admin, "direct-request-declined", requestRow, {
      status: "declined",
      responded_at: now,
    });
    return { status: "declined", request_id: requestId };
  }
  if (act !== "accept" || !isRecipient) throw new Error("Invalid action");
  const now = new Date().toISOString();
  const { data: conversation, error: convErr } = await admin.from("chat_conversations").insert({
    type: "direct", created_by: requestRow.sender_id, owner_id: null, max_members: 2,
  }).select("id").single();
  if (convErr || !conversation) throw new Error("Failed to create conversation");
  const conversationId = conversation.id as string;
  await admin.from("chat_conversation_members").insert([
    { conversation_id: conversationId, user_id: requestRow.sender_id, role: "member", status: "active", joined_at: now },
    { conversation_id: conversationId, user_id: requestRow.recipient_id, role: "member", status: "active", joined_at: now },
  ]);
  await admin.from("chat_direct_requests")
    .update({ status: "accepted", responded_at: now }).eq("id", requestId);

  const profileIds = [requestRow.sender_id as string, requestRow.recipient_id as string];
  const rawProfiles = await enrichUserProfiles(admin, profileIds);
  const convRow = buildDirectConversationRow(
    conversationId,
    requestRow.sender_id as string,
    requestRow.recipient_id as string,
    now,
  );
  const contactForSender = {
    user_id: requestRow.recipient_id as string,
    conversation_id: conversationId,
    label: profileDisplayLabel(rawProfiles[requestRow.recipient_id as string]),
    email: rawProfiles[requestRow.recipient_id as string]?.email ?? null,
  };
  const contactForRecipient = {
    user_id: requestRow.sender_id as string,
    conversation_id: conversationId,
    label: profileDisplayLabel(rawProfiles[requestRow.sender_id as string]),
    email: rawProfiles[requestRow.sender_id as string]?.email ?? null,
  };
  const acceptedPayload = {
    request_id: requestId,
    sender_id: requestRow.sender_id,
    recipient_id: requestRow.recipient_id,
    accepted_at: now,
    conversation: convRow,
    contact_for_sender: contactForSender,
    contact_for_recipient: contactForRecipient,
    profiles: profilesToJson(rawProfiles),
  };
  await publishDirectRequestEvent(admin, "direct-request-accepted", requestRow, acceptedPayload);

  return {
    status: "accepted",
    conversation_id: conversationId,
    request_id: requestId,
    conversation: convRow,
    contact: contactForRecipient,
    profiles: profilesToJson(rawProfiles),
    ...acceptedPayload,
  };
}

export async function actionCreateGroup(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const name = trimText(payload.name);
  const description = payload.description != null ? trimText(payload.description) : "";
  const allowInvites = payload.allow_member_invites === true;
  let maxMembers = CHAT_MAX_GROUP_MEMBERS();
  if (payload.max_members !== undefined) {
    const n = parseInt(String(payload.max_members), 10);
    if (Number.isFinite(n) && n >= 2) maxMembers = Math.min(n, CHAT_MAX_GROUP_MEMBERS());
  }
  if (!name || !/\S/.test(name)) throw new Error("Group name is required");
  if (name.length > GROUP_NAME_MAX) throw new Error("Group name too long");
  const now = new Date().toISOString();
  const { data: conversation, error: convErr } = await admin.from("chat_conversations").insert({
    type: "group", name, description: description || null, created_by: user.id, owner_id: user.id,
    max_members: maxMembers, allow_member_invites: allowInvites,
  }).select("*").single();
  if (convErr || !conversation) throw new Error("Failed to create group");
  await admin.from("chat_conversation_members").insert({
    conversation_id: conversation.id, user_id: user.id, role: "owner", status: "active", joined_at: now,
  });
  return { conversation };
}

export async function actionInviteToGroup(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  const invitedUserId = trimText(payload.invited_user_id);
  const message = payload.message != null ? trimText(payload.message) : "";
  if (!conversationId || !invitedUserId) throw new Error("conversation_id and invited_user_id required");
  if (message.length > GROUP_INVITE_MSG_MAX) throw new Error("Invite message too long");
  const { data: conv } = await admin.from("chat_conversations")
    .select("id, type, max_members, allow_member_invites, is_archived").eq("id", conversationId).maybeSingle();
  if (!conv || conv.type !== "group" || conv.is_archived) throw new Error("Group not found");
  const membership = await getMemberRole(admin, conversationId, user.id);
  const canInvite = membership?.status === "active" &&
    (membership.role === "owner" || membership.role === "admin" || conv.allow_member_invites);
  if (!canInvite) throw new Error("Forbidden");
  if (await isBlockedEitherWay(admin, user.id, invitedUserId)) throw new Error("User unavailable");
  const status = await groupInviteStatus(admin, user.id, invitedUserId, conversationId);
  if (status === "already_member") throw new Error("User is already in this group");
  if (status === "invite_pending") throw new Error("Invite already pending");
  const { count } = await admin.from("chat_conversation_members")
    .select("id", { count: "exact", head: true }).eq("conversation_id", conversationId).eq("status", "active");
  if ((count ?? 0) >= (conv.max_members as number)) throw new Error("Group is full");
  const { data: invite, error } = await admin.from("chat_group_invites").insert({
    conversation_id: conversationId, invited_by: user.id, invited_user_id: invitedUserId,
    message: message || null, status: "pending",
  }).select("*").single();
  if (error || !invite) throw new Error("Failed to create invite");
  const inviter = (await enrichUserProfiles(admin, [user.id]))[user.id];
  const enriched = {
    ...invite,
    group_name: conv.name ?? null,
    inviter_name: profileDisplayLabel(inviter),
    inviter_email: inviter?.email ?? null,
    member_count: count ?? 0,
  };
  await notifyUser(invitedUserId, "group-invite-created", { invite: enriched });
  return { invite: enriched };
}

export async function actionUpdateGroup(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  if (!conversationId) throw new Error("conversation_id required");
  const membership = await getMemberRole(admin, conversationId, user.id);
  if (!membership || membership.status !== "active" || !isGroupAdmin(membership.role)) {
    throw new Error("Forbidden");
  }
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (payload.name !== undefined) {
    const n = trimText(payload.name);
    if (!n) throw new Error("Name cannot be empty");
    updates.name = n;
  }
  if (payload.description !== undefined) updates.description = trimText(payload.description) || null;
  if (payload.allow_member_invites !== undefined) {
    updates.allow_member_invites = payload.allow_member_invites === true;
  }
  if (payload.avatar_url !== undefined) {
    const av = trimText(payload.avatar_url);
    if (av && !av.startsWith(`${conversationId}/`)) {
      throw new Error("Invalid group avatar path");
    }
    updates.avatar_url = av || null;
  }
  const { data: conversation, error } = await admin.from("chat_conversations")
    .update(updates).eq("id", conversationId).select("*").single();
  if (error || !conversation) throw new Error("Failed to update group");
  const convOut = {
    ...conversation,
    avatar_url: groupAvatarPublicUrl((conversation.avatar_url as string | null) ?? null),
  };
  await notifyConversation(conversationId, "group-updated", {
    conversation_id: conversationId,
    ...updates,
  });
  return { conversation: convOut };
}

export async function actionCreateGroupAvatarUpload(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  const sizeBytes = Number(payload.size_bytes);
  if (!conversationId) throw new Error("conversation_id required");
  const membership = await getMemberRole(admin, conversationId, user.id);
  if (!membership || membership.status !== "active" || !isGroupAdmin(membership.role)) {
    throw new Error("Forbidden");
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > 32 * 1024) {
    throw new Error("Group photo must be under 32 KB");
  }
  const storagePath = `${conversationId}/avatar.webp`;
  const { data, error } = await admin.storage.from("group-avatars").createSignedUploadUrl(storagePath);
  if (error || !data) throw new Error(error?.message ?? "Failed to create upload URL");
  return {
    storage_path: storagePath,
    token: data.token,
    signed_url: data.signedUrl,
  };
}

export async function actionLeaveGroup(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  const { data: conv } = await admin.from("chat_conversations").select("type, owner_id").eq("id", conversationId).maybeSingle();
  if (!conv || conv.type !== "group") throw new Error("Group not found");
  if (conv.owner_id === user.id) throw new Error("Owner cannot leave; archive instead");
  await admin.from("chat_conversation_members")
    .update({ status: "left" }).eq("conversation_id", conversationId).eq("user_id", user.id);
  return { status: "left" };
}

export async function actionArchiveGroup(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const conversationId = trimText(payload.conversation_id);
  const { data: conv } = await admin.from("chat_conversations").select("owner_id").eq("id", conversationId).maybeSingle();
  if (!conv || conv.owner_id !== user.id) throw new Error("Forbidden");
  await admin.from("chat_conversations").update({ is_archived: true }).eq("id", conversationId);
  return { status: "archived" };
}

export async function actionUpdateSettings(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const patch: Record<string, unknown> = { user_id: user.id, updated_at: new Date().toISOString() };
  const keys = ["allow_name_search", "allow_email_search", "allow_direct_requests", "mute_notifications", "show_online_status"] as const;
  for (const k of keys) {
    if (payload[k] !== undefined) patch[k] = !!payload[k];
  }
  const { data: settings, error } = await admin.from("chat_user_settings").upsert(patch).select("*").single();
  if (error || !settings) throw new Error("Failed to save settings");
  return { settings };
}

export async function actionUnblockUser(ctx: Ctx, payload: Record<string, unknown>) {
  const { user, admin } = ctx;
  const blockedId = trimText(payload.blocked_id);
  if (!blockedId) throw new Error("blocked_id required");
  await admin.from("chat_blocked_users").delete().eq("blocker_id", user.id).eq("blocked_id", blockedId);
  return { status: "unblocked" };
}

// Route string action names from the client to handler functions.
export async function dispatchChatAction(
  ctx: Ctx,
  action: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  switch (action) {
    case "fetchBootstrap":
      return actionFetchBootstrap(ctx);
    case "fetchInbox":
      return actionFetchInbox(ctx);
    case "fetchRequests":
      return actionFetchRequests(ctx);
    case "fetchSettings":
      return actionFetchSettings(ctx);
    case "fetchConversation":
      return actionFetchConversation(ctx, payload);
    case "fetchMessagesDelta":
      return actionFetchMessagesDelta(ctx, payload);
    case "searchUsers":
      return actionSearchUsers(ctx, payload);
    case "fetchContactsForGroupInvite":
      return actionFetchContactsForGroupInvite(ctx, payload);
    case "sendDirectRequest":
      return actionSendDirectRequest(ctx, payload);
    case "respondDirectRequest":
      return actionRespondDirectRequest(ctx, payload);
    case "createGroup":
      return actionCreateGroup(ctx, payload);
    case "updateGroup":
      return actionUpdateGroup(ctx, payload);
    case "archiveGroup":
      return actionArchiveGroup(ctx, payload);
    case "inviteToGroup":
      return actionInviteToGroup(ctx, payload);
    case "respondGroupInvite":
      return actionRespondGroupInvite(ctx, payload);
    case "removeMember":
    case "promoteMember":
    case "demoteMember": {
      const conversationId = trimText(payload.conversation_id);
      const targetId = trimText(payload.user_id);
      const membership = await getMemberRole(ctx.admin, conversationId, ctx.user.id);
      if (!membership || !isGroupAdmin(membership.role)) throw new Error("Forbidden");
      if (action === "removeMember") {
        await ctx.admin.from("chat_conversation_members")
          .update({ status: "removed" }).eq("conversation_id", conversationId).eq("user_id", targetId);
      } else if (action === "promoteMember") {
        await ctx.admin.from("chat_conversation_members")
          .update({ role: "admin" }).eq("conversation_id", conversationId).eq("user_id", targetId);
      } else {
        await ctx.admin.from("chat_conversation_members")
          .update({ role: "member" }).eq("conversation_id", conversationId).eq("user_id", targetId);
      }
      return { status: "ok" };
    }
    case "sendMessage":
      return actionSendMessage(ctx, payload);
    case "editMessage":
      return actionEditMessage(ctx, payload);
    case "deleteMessage":
      return actionDeleteMessage(ctx, payload);
    case "blockUser":
      return actionBlockUser(ctx, payload);
    case "unblockUser":
      return actionUnblockUser(ctx, payload);
    case "markRead":
      return actionMarkRead(ctx, payload);
    case "markMessageDelivered":
      return actionMarkMessageDelivered(ctx, payload);
    case "createAttachmentUpload":
      return actionCreateAttachmentUpload(ctx, payload);
    case "createGroupAvatarUpload":
      return actionCreateGroupAvatarUpload(ctx, payload);
    case "getAttachmentSignedUrl":
      return actionGetAttachmentSignedUrl(ctx, payload);
    case "deleteDirectChat":
      return actionDeleteDirectChat(ctx, payload);
    case "leaveGroup":
      return actionLeaveGroup(ctx, payload);
    case "updateSettings":
      return actionUpdateSettings(ctx, payload);
    default:
      throw new Error(`Unknown action: ${action}`);
  }
}
