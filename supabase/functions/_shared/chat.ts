/**
 * Shared chat helpers: CORS, JWT auth, Ably channels, and user profile enrichment.
 * Edge functions import this instead of duplicating auth and realtime setup.
 */
import { createClient, type SupabaseClient, type User } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import Ably from "https://esm.sh/ably@2.6.0";
import { webOrigin } from "./webOrigin.js";

export const CORS_ALLOWLIST = new Set<string>([
  webOrigin,
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
]);

/** LAN dev origins (Vite on phone): 192.168.x.x, 10.x, 172.16-31.x on ports 5173/5174 */
const PRIVATE_DEV_ORIGIN =
  /^https?:\/\/(?:localhost|127\.0\.0\.1|(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2,3}):(5173|5174)$/;

export function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  if (CORS_ALLOWLIST.has(origin)) return true;
  return PRIVATE_DEV_ORIGIN.test(origin);
}

export function handleCorsPreflightIfNeeded(
  req: Request,
  corsHeaders: Record<string, string>,
): Response | null {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }
  return null;
}

export function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowOrigin = isAllowedOrigin(origin) ? origin : webOrigin;
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-my-custom-header, prefer",
  };
}

export function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function envInt(name: string, fallback: number): number {
  const raw = Deno.env.get(name);
  if (!raw) return fallback;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export const CHAT_MAX_MESSAGE_LENGTH = () =>
  envInt("CHAT_MAX_MESSAGE_LENGTH", 2000);
export const CHAT_MAX_GROUP_MEMBERS = () =>
  envInt("CHAT_MAX_GROUP_MEMBERS", 50);
export const CHAT_REQUEST_MESSAGE_MAX_LENGTH = () =>
  envInt("CHAT_REQUEST_MESSAGE_MAX_LENGTH", 300);

export const GROUP_NAME_MAX = 40;
export const GROUP_DESC_MAX = 200;
export const GROUP_INVITE_MSG_MAX = 300;

export function trimText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim();
}

export function requireNonEmptyText(value: string, field: string): string | Response {
  if (!value || !/\S/.test(value)) {
    return jsonResponse({ error: `${field} is required` }, 400, {});
  }
  return value;
}

export function userNotificationChannel(userId: string): string {
  return `chat:user:${userId}:notifications`;
}

export function conversationMessagesChannel(conversationId: string): string {
  return `chat:conversation:${conversationId}:messages`;
}

export function conversationTypingChannel(conversationId: string): string {
  return `chat:conversation:${conversationId}:typing`;
}

export function conversationPresenceChannel(conversationId: string): string {
  return `chat:conversation:${conversationId}:presence`;
}

export type AuthContext = {
  user: User;
  supabase: SupabaseClient;
  admin: SupabaseClient;
  corsHeaders: Record<string, string>;
};

// Validates Bearer JWT with anon client; admin client bypasses RLS for chat tables.
export async function authenticateRequest(req: Request): Promise<AuthContext | Response> {
  const corsHeaders = corsHeadersFor(req);
  const preflight = handleCorsPreflightIfNeeded(req, corsHeaders);
  if (preflight) return preflight;

  const authHeader = req.headers.get("Authorization") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!authHeader.startsWith("Bearer ")) {
    return jsonResponse({ error: "Unauthorized" }, 401, corsHeaders);
  }
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ error: "Server configuration missing" }, 500, corsHeaders);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user }, error: userErr } = await supabase.auth.getUser();
  if (userErr || !user) {
    return jsonResponse({ error: "Invalid session" }, 401, corsHeaders);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  return { user, supabase, admin, corsHeaders };
}

export async function parseJsonBody(req: Request): Promise<Record<string, unknown>> {
  const raw = await req.text().catch(() => "");
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : {};
  } catch {
    return {};
  }
}

export async function getActiveConversationIds(
  admin: SupabaseClient,
  userId: string,
): Promise<string[]> {
  const { data, error } = await admin
    .from("chat_conversation_members")
    .select("conversation_id")
    .eq("user_id", userId)
    .eq("status", "active");
  if (error || !data) return [];
  return data.map((r) => r.conversation_id as string);
}

export async function isActiveMember(
  admin: SupabaseClient,
  conversationId: string,
  userId: string,
): Promise<boolean> {
  const { data } = await admin
    .from("chat_conversation_members")
    .select("id")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  return !!data;
}

export async function isBlockedEitherWay(
  admin: SupabaseClient,
  userA: string,
  userB: string,
): Promise<boolean> {
  const { data } = await admin
    .from("chat_blocked_users")
    .select("id")
    .or(
      `and(blocker_id.eq.${userA},blocked_id.eq.${userB}),and(blocker_id.eq.${userB},blocked_id.eq.${userA})`,
    )
    .limit(1);
  return (data?.length ?? 0) > 0;
}

// Each conversation gets subscribe-only message channels; typing/presence can publish.
export function buildAblyCapabilities(
  userId: string,
  conversationIds: string[],
): Record<string, string[]> {
  const capability: Record<string, string[]> = {
    [userNotificationChannel(userId)]: ["subscribe"],
  };
  for (const conversationId of conversationIds) {
    capability[conversationMessagesChannel(conversationId)] = ["subscribe"];
    capability[conversationTypingChannel(conversationId)] = ["subscribe", "publish"];
    capability[conversationPresenceChannel(conversationId)] = [
      "subscribe",
      "presence",
    ];
  }
  return capability;
}

let ablyRest: InstanceType<typeof Ably.Rest> | null = null;

function getAblyRest(): InstanceType<typeof Ably.Rest> | null {
  const key = Deno.env.get("ABLY_API_KEY");
  if (!key?.trim()) return null;
  if (!ablyRest) {
    ablyRest = new Ably.Rest({ key });
  }
  return ablyRest;
}

export async function createAblyTokenRequest(
  userId: string,
  conversationIds: string[],
): Promise<Record<string, unknown> | null> {
  const rest = getAblyRest();
  if (!rest) return null;
  const capability = buildAblyCapabilities(userId, conversationIds);
  const tokenRequest = await rest.auth.createTokenRequest({
    clientId: userId,
    capability: JSON.stringify(capability),
    ttl: 60 * 60 * 1000,
  });
  return tokenRequest as unknown as Record<string, unknown>;
}

export async function publishAblyEvent(
  channelName: string,
  eventName: string,
  data: Record<string, unknown>,
): Promise<void> {
  const rest = getAblyRest();
  if (!rest) return;
  const channel = rest.channels.get(channelName);
  await channel.publish(eventName, data);
}

export async function notifyUser(
  userId: string,
  eventName: string,
  data: Record<string, unknown>,
): Promise<void> {
  await publishAblyEvent(userNotificationChannel(userId), eventName, data);
}

export async function notifyConversation(
  conversationId: string,
  eventName: string,
  data: Record<string, unknown>,
): Promise<void> {
  await publishAblyEvent(
    conversationMessagesChannel(conversationId),
    eventName,
    data,
  );
}

export async function getMemberUserIds(
  admin: SupabaseClient,
  conversationId: string,
  status = "active",
): Promise<string[]> {
  const { data } = await admin
    .from("chat_conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId)
    .eq("status", status);
  return (data ?? []).map((r) => r.user_id as string);
}

export type ChatUserProfile = {
  user_id: string;
  email: string | null;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  bio: string | null;
};

const SUPABASE_PUBLIC_URL = () => Deno.env.get("SUPABASE_URL") ?? "";

export function profileAvatarPublicUrl(
  storagePath: string | null,
  version?: string | null,
): string | null {
  if (!storagePath?.trim()) return null;
  if (/^https?:\/\//i.test(storagePath)) {
    if (!version) return storagePath;
    const sep = storagePath.includes("?") ? "&" : "?";
    return `${storagePath}${sep}v=${encodeURIComponent(String(version))}`;
  }
  const base = SUPABASE_PUBLIC_URL();
  if (!base) return null;
  const url = `${base}/storage/v1/object/public/profile-avatars/${storagePath.replace(/^\//, "")}`;
  if (!version) return url;
  return `${url}?v=${encodeURIComponent(String(version))}`;
}

export function groupAvatarPublicUrl(storagePath: string | null): string | null {
  if (!storagePath?.trim()) return null;
  if (/^https?:\/\//i.test(storagePath)) return storagePath;
  const base = SUPABASE_PUBLIC_URL();
  if (!base) return null;
  return `${base}/storage/v1/object/public/group-avatars/${storagePath.replace(/^\//, "")}`;
}

export function splitDisplayName(displayName: string | null): {
  first_name: string | null;
  last_name: string | null;
} {
  if (!displayName?.trim()) return { first_name: null, last_name: null };
  const parts = displayName.trim().split(/\s+/);
  if (parts.length === 1) return { first_name: parts[0], last_name: null };
  return { first_name: parts[0], last_name: parts.slice(1).join(" ") };
}

export function profileDisplayLabel(profile: ChatUserProfile | undefined): string {
  if (!profile) return "User";
  if (profile.first_name && profile.last_name) {
    return `${profile.first_name} ${profile.last_name}`;
  }
  if (profile.first_name) return profile.first_name;
  if (profile.display_name?.trim()) return profile.display_name.trim();
  if (profile.email) return profile.email;
  return "User";
}

export function profilesToJson(
  profiles: Record<string, ChatUserProfile>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [id, p] of Object.entries(profiles)) {
    out[id] = { ...p, label: profileDisplayLabel(p) };
  }
  return out;
}

export const MESSAGE_EDIT_WINDOW_MS = 60 * 60 * 1000;

export async function fetchPublicProfiles(
  admin: SupabaseClient,
  userIds: string[],
): Promise<Record<string, { user_id: string; display_name: string | null; avatar_url: string | null; bio: string | null }>> {
  if (!userIds.length) return {};
  const { data } = await admin
    .from("profiles")
    .select("user_id, display_name, avatar_url, bio, updated_at")
    .in("user_id", userIds);
  const map: Record<string, { user_id: string; display_name: string | null; avatar_url: string | null; bio: string | null }> = {};
  for (const row of data ?? []) {
    const rawAvatar = (row.avatar_url as string | null) ?? null;
    const version = (row.updated_at as string | null) ?? null;
    map[row.user_id as string] = {
      user_id: row.user_id as string,
      display_name: (row.display_name as string | null) ?? null,
      avatar_url: profileAvatarPublicUrl(rawAvatar, version),
      bio: (row.bio as string | null) ?? null,
    };
  }
  return map;
}

export async function enrichUserProfiles(
  admin: SupabaseClient,
  userIds: string[],
): Promise<Record<string, ChatUserProfile>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (!unique.length) return {};
  const profiles = await fetchPublicProfiles(admin, unique);
  const map: Record<string, ChatUserProfile> = {};
  await Promise.all(
    unique.map(async (id) => {
      const p = profiles[id];
      const { data: authData } = await admin.auth.admin.getUserById(id);
      const authUser = authData?.user;
      const meta = (authUser?.user_metadata ?? {}) as Record<string, unknown>;
      const email = authUser?.email ?? null;
      const display_name =
        (p?.display_name as string | null) ??
        (typeof meta.display_name === "string" ? meta.display_name : null) ??
        (typeof meta.name === "string" ? meta.name : null) ??
        (typeof meta.full_name === "string" ? meta.full_name : null);
      const fromDisplay = splitDisplayName(display_name);
      const first_name =
        (typeof meta.first_name === "string" ? meta.first_name : null) ??
        (typeof meta.given_name === "string" ? meta.given_name : null) ??
        fromDisplay.first_name;
      const last_name =
        (typeof meta.last_name === "string" ? meta.last_name : null) ??
        (typeof meta.family_name === "string" ? meta.family_name : null) ??
        fromDisplay.last_name;
      map[id] = {
        user_id: id,
        email,
        display_name,
        first_name,
        last_name,
        avatar_url: p?.avatar_url ?? null,
        bio: p?.bio ?? null,
      };
    }),
  );
  return map;
}

export async function getMemberRole(
  admin: SupabaseClient,
  conversationId: string,
  userId: string,
): Promise<{ role: string; status: string } | null> {
  const { data } = await admin
    .from("chat_conversation_members")
    .select("role, status")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();
  return data as { role: string; status: string } | null;
}

export function isGroupAdmin(role: string | undefined): boolean {
  return role === "owner" || role === "admin";
}

export type ChatUserSettingsRow = {
  allow_name_search: boolean;
  allow_email_search: boolean;
  allow_direct_requests: boolean;
  mute_notifications: boolean;
  show_online_status: boolean;
};

export async function getChatUserSettings(
  admin: SupabaseClient,
  userId: string,
): Promise<ChatUserSettingsRow> {
  const { data } = await admin
    .from("chat_user_settings")
    .select("allow_name_search, allow_email_search, allow_direct_requests, mute_notifications, show_online_status")
    .eq("user_id", userId)
    .maybeSingle();
  return {
    allow_name_search: data?.allow_name_search ?? true,
    allow_email_search: data?.allow_email_search ?? true,
    allow_direct_requests: data?.allow_direct_requests ?? true,
    mute_notifications: data?.mute_notifications ?? false,
    show_online_status: data?.show_online_status ?? true,
  };
}

function authUserDisplayName(meta: Record<string, unknown>): string {
  for (const key of ["full_name", "display_name", "name"]) {
    const v = meta[key];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  const first = typeof meta.first_name === "string" ? meta.first_name.trim() : "";
  const last = typeof meta.last_name === "string" ? meta.last_name.trim() : "";
  if (first || last) return `${first} ${last}`.trim();
  return "";
}

function authUserMatchesQuery(
  email: string | undefined,
  displayName: string,
  query: string,
): boolean {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return false;

  if (query.includes("@")) {
    const em = (email ?? "").toLowerCase();
    return em === normalized || em.includes(normalized);
  }

  const parts = normalized.split(/\s+/).filter(Boolean);
  const name = displayName.toLowerCase();
  if (!name) return false;
  if (name.includes(normalized)) return true;
  return parts.every((p) => name.includes(p));
}

/** Scan auth users — names often live in user_metadata, not profiles.display_name. */
export async function searchAuthUserIds(
  admin: SupabaseClient,
  query: string,
  excludeUserId: string,
  limit = 25,
): Promise<string[]> {
  const ids: string[] = [];
  let page = 1;
  const perPage = 200;
  const maxPages = 25;
  const isExactEmail = query.includes("@") && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(query.trim());

  while (ids.length < limit && page <= maxPages) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) break;
    const users = data?.users ?? [];
    for (const u of users) {
      if (!u.id || u.id === excludeUserId) continue;
      const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
      const displayName = authUserDisplayName(meta);
      if (authUserMatchesQuery(u.email, displayName, query)) {
        ids.push(u.id);
        if (ids.length >= limit) break;
      }
    }
    if (isExactEmail && ids.length) break;
    if (users.length < perPage) break;
    page += 1;
  }

  return [...new Set(ids)];
}

export async function searchProfileUserIds(
  admin: SupabaseClient,
  query: string,
  excludeUserId: string,
  limit = 25,
): Promise<string[]> {
  if (query.includes("@")) return [];

  const trimmed = query.trim();
  const normalized = trimmed.toLowerCase();
  const parts = trimmed.split(/\s+/).filter(Boolean);
  const fuzzyPattern = `%${parts.join("%")}%`;

  const { data: rows } = await admin
    .from("profiles")
    .select("user_id, display_name")
    .neq("user_id", excludeUserId)
    .not("display_name", "is", null)
    .ilike("display_name", fuzzyPattern)
    .limit(limit * 3);

  const scored = new Map<string, number>();

  const scoreRow = (id: string, displayName: string | null) => {
    const name = (displayName ?? "").toLowerCase();
    if (!name) return;
    let score = 10;
    if (name === normalized) score = 100;
    else if (name.startsWith(normalized)) score = 85;
    else if (parts.every((p) => name.includes(p.toLowerCase()))) score = 65;
    else score = 40;
    scored.set(id, Math.max(scored.get(id) ?? 0, score));
  };

  for (const row of rows ?? []) {
    scoreRow(row.user_id as string, row.display_name as string | null);
  }

  if (parts.length === 1 && parts[0].length >= 2) {
    const { data: broad } = await admin
      .from("profiles")
      .select("user_id, display_name")
      .neq("user_id", excludeUserId)
      .not("display_name", "is", null)
      .ilike("display_name", `%${parts[0]}%`)
      .limit(limit * 2);
    for (const row of broad ?? []) {
      scoreRow(row.user_id as string, row.display_name as string | null);
    }
  }

  return [...scored.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([id]) => id);
}
