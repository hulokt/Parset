import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { calendarOrigins, matchesCalendarRequest } from "./compatibility.ts";

const CALENDAR_BASE = "https://www.googleapis.com/calendar/v3";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const READ_SCOPES = [
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events.readonly",
];
const WRITE_SCOPE = "https://www.googleapis.com/auth/calendar.events.owned";
const url = Deno.env.get("SUPABASE_URL")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const { production, origins } = calendarOrigins(key => Deno.env.get(key));
const redirectUri = (Deno.env.get("GOOGLE_CALENDAR_CALLBACK_URL") || url + "/functions/v1/google-calendar/callback").trim();
const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const encode = new TextEncoder();

class RequestError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}
type Tokens = { access: string; refresh: string; expires: number; scopes: string[] };
type Connection = { user_id: string; account_label: string | null; credentials: string; updated_at: string; preferences: { selected: string[]; destination: string | null; busyOnly: boolean } };
type Calendar = { id: string; summary: string; primary: boolean; accessRole: string; timeZone?: string };

const clientId = () => Deno.env.get("GOOGLE_CALENDAR_CLIENT_ID")?.trim();
const clientSecret = () => Deno.env.get("GOOGLE_CALENDAR_CLIENT_SECRET")?.trim();
const configured = () => Boolean(clientId() && clientSecret() && Deno.env.get("GOOGLE_CALENDAR_TOKEN_KEY"));
const b64 = (input: Uint8Array) => btoa(String.fromCharCode(...input));
const bytes = (input: string) => Uint8Array.from(atob(input), char => char.charCodeAt(0));
const base64url = (input: Uint8Array) => b64(input).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const digest = async (input: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", encode.encode(input)));
const hash = async (input: string) => Array.from(await digest(input), value => value.toString(16).padStart(2, "0")).join("");
const clientKey = async () => {
  const raw = bytes(Deno.env.get("GOOGLE_CALENDAR_TOKEN_KEY") || "");
  if (raw.length !== 32) throw new RequestError(503, "calendar_not_configured");
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
};
async function seal(tokens: Tokens, userId: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encode.encode(userId) }, await clientKey(), encode.encode(JSON.stringify(tokens)));
  return b64(iv) + "." + b64(new Uint8Array(ciphertext));
}
async function unseal(row: Connection): Promise<Tokens> {
  const [iv, value] = row.credentials.split(".");
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(iv), additionalData: encode.encode(row.user_id) }, await clientKey(), bytes(value));
  return JSON.parse(new TextDecoder().decode(plaintext));
}

async function requestJson(input: string, init: RequestInit = {}) {
  const response = await fetch(input, { ...init, signal: AbortSignal.timeout(9000) });
  if (response.status === 204) return null;
  return { status: response.status, body: await response.json().catch(() => ({})) };
}
async function tokenRequest(params: Record<string, string>) {
  const result = await requestJson(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({ client_id: clientId()!, client_secret: clientSecret()!, ...params }),
  });
  if (result?.body.error === "invalid_grant") throw new RequestError(409, "calendar_reconnect");
  if (result?.status !== 200 || !result.body.access_token) throw new RequestError(502, "calendar_provider_unavailable");
  return result.body;
}
async function connection(userId: string): Promise<Connection | null> {
  const { data, error } = await db.from("google_calendar_connections").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new RequestError(503, "calendar_storage_unavailable");
  return data;
}
async function activeTokens(row: Connection) {
  const tokens = await unseal(row);
  if (tokens.expires > Date.now() + 60_000) return tokens;
  const refreshed = await tokenRequest({ grant_type: "refresh_token", refresh_token: tokens.refresh });
  const updated: Tokens = { ...tokens, access: refreshed.access_token, refresh: refreshed.refresh_token || tokens.refresh,
    expires: Date.now() + Number(refreshed.expires_in) * 1000, scopes: refreshed.scope ? refreshed.scope.split(" ") : tokens.scopes };
  const { data, error } = await db.from("google_calendar_connections").update({ credentials: await seal(updated, row.user_id), updated_at: new Date().toISOString() })
    .eq("user_id", row.user_id).eq("credentials", row.credentials).select("user_id").maybeSingle();
  if (error) throw new RequestError(503, "calendar_storage_unavailable");
  if (data) return updated;
  const latest = await connection(row.user_id);
  if (!latest) throw new RequestError(409, "calendar_reconnect");
  return unseal(latest);
}
async function google(path: string, token: string, init: RequestInit = {}, accepted: number[] = []) {
  const result = await requestJson(CALENDAR_BASE + path, { ...init, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...init.headers } });
  if (!result) return { status: 204, body: {} };
  if (result.status >= 200 && result.status < 300 || accepted.includes(result.status)) return result;
  if (result.status === 401) throw new RequestError(409, "calendar_reconnect");
  if (result.status === 403) throw new RequestError(403, "calendar_permission");
  if (result.status === 404 || result.status === 410) throw new RequestError(404, "calendar_event_missing");
  if (result.status === 412) throw new RequestError(409, "calendar_version_conflict");
  if (result.status === 429) throw new RequestError(429, "calendar_rate_limit");
  throw new RequestError(502, "calendar_provider_unavailable");
}
async function listCalendars(tokens: Tokens): Promise<Calendar[]> {
  if (!tokens.scopes.includes(READ_SCOPES[0])) return [];
  const list: Calendar[] = [];
  let page = "";
  do {
    const query = new URLSearchParams({ maxResults: "250", fields: "nextPageToken,items(id,summary,summaryOverride,primary,accessRole,timeZone)" });
    if (page) query.set("pageToken", page);
    const { body } = await google("/users/me/calendarList?" + query, tokens.access);
    list.push(...(body.items ?? []).map((item: Calendar & { summaryOverride?: string }) => ({
      id: item.id, summary: item.summaryOverride || item.summary, primary: Boolean(item.primary), accessRole: item.accessRole, timeZone: item.timeZone,
    })));
    page = body.nextPageToken || "";
  } while (page && list.length < 2500);
  return list;
}
// Google's redirect proves nothing about who is at the keyboard, so it stores and activates nothing.
// It only hands the one-time code back to the site. The connection is made by finish(), which needs
// both the Parset session and the key held by the browser tab that started the flow.
const OPAQUE = /^[A-Za-z0-9_-]{43}$/;
function sendTo(location: string) {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
function redirect(origin: string, status: string) {
  return sendTo(origin + "/calendar?googleCalendar=" + status);
}
async function callback(parsed: URL) {
  const state = parsed.searchParams.get("state") || "";
  if (!OPAQUE.test(state)) return redirect(production, "failed");
  const digestOfState = await hash(state);
  const { data: saved, error } = await db.from("google_calendar_oauth_states").select("*")
    .eq("digest", digestOfState).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error || !saved || !origins.has(saved.return_origin)) return redirect(production, "failed");
  const code = parsed.searchParams.get("code");
  if (parsed.searchParams.has("error") || !code || code.length > 2048) {
    await db.from("google_calendar_oauth_states").delete().eq("digest", digestOfState);
    return redirect(saved.return_origin, parsed.searchParams.has("error") ? "denied" : "failed");
  }
  // Leave only two minutes to finish.
  const soon = new Date(Math.min(Date.parse(saved.expires_at), Date.now() + 2 * 60_000)).toISOString();
  await db.from("google_calendar_oauth_states").update({ expires_at: soon }).eq("digest", digestOfState);
  // A fragment is never sent to a server, so the code stays out of host logs and referrers.
  // The names avoid "code", which the Supabase client would mistake for a sign-in code.
  return sendTo(saved.return_origin + "/calendar#" + new URLSearchParams({ googleCalendar: "finish", gcState: state, gcCode: code }));
}
async function finish(userId: string, origin: string, input: Record<string, unknown>) {
  const { state, code, browserKey } = input;
  const refuse = () => new RequestError(400, "calendar_connect_failed");
  if (typeof state !== "string" || !OPAQUE.test(state) || typeof browserKey !== "string" || !OPAQUE.test(browserKey)
    || typeof code !== "string" || !code || code.length > 2048) throw refuse();
  const digestOfState = await hash(state);
  const { data: saved, error } = await db.from("google_calendar_oauth_states").select("*")
    .eq("digest", digestOfState).eq("user_id", userId).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (error) throw new RequestError(503, "calendar_storage_unavailable");
  const [verifier, keyHash] = String(saved?.verifier ?? "").split(".");
  if (!saved || saved.return_origin !== origin || keyHash !== await hash(browserKey)) throw refuse();
  // Claim the row before using it: a second request finds nothing.
  const { data: claimed, error: claimError } = await db.from("google_calendar_oauth_states").delete()
    .eq("digest", digestOfState).eq("user_id", userId).select("*").maybeSingle();
  if (claimError) throw new RequestError(503, "calendar_storage_unavailable");
  if (!claimed) throw refuse();
  const raw = await tokenRequest({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri });
  const tokens: Tokens = { access: raw.access_token, refresh: raw.refresh_token || "", expires: Date.now() + Number(raw.expires_in) * 1000,
    scopes: typeof raw.scope === "string" ? raw.scope.split(" ") : [] };
  const primary = (await listCalendars(tokens)).find(calendar => calendar.primary);
  const previous = await connection(userId);
  const sameAccount = primary && previous?.account_label === primary.id;
  if (!tokens.refresh && sameAccount && previous) tokens.refresh = (await unseal(previous)).refresh;
  if (!tokens.refresh) throw refuse();
  if (previous && !sameAccount) {
    const { error } = await db.from("google_calendar_event_links").delete().eq("user_id", userId);
    if (error) throw new RequestError(503, "calendar_storage_unavailable");
  }
  const { error: saveError } = await db.from("google_calendar_connections").upsert({
    user_id: userId, account_label: primary?.id || null, credentials: await seal(tokens, userId),
    preferences: sameAccount ? previous!.preferences : { selected: primary ? [primary.id] : [], destination: primary?.accessRole === "owner" ? primary.id : null, busyOnly: false },
    updated_at: new Date().toISOString(),
  });
  if (saveError) throw new RequestError(503, "calendar_storage_unavailable");
}
function iso(value: unknown) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new RequestError(400, "calendar_invalid_date");
  return new Date(value).toISOString();
}
function stringId(value: unknown) {
  if (typeof value !== "string" || !value.length || value.length > 1024) throw new RequestError(400, "calendar_invalid_input");
  return value;
}
function uuid(value: unknown) {
  const id = stringId(value);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new RequestError(400, "calendar_invalid_input");
  return id;
}
function eventPayload(input: Record<string, unknown>) {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title || title.length > 200) throw new RequestError(400, "calendar_invalid_title");
  const date = (value: unknown) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || iso(value).slice(0, 10) !== value) throw new RequestError(400, "calendar_invalid_date");
    return value;
  };
  const allDay = input.allDay === true;
  const start = allDay ? { date: date(input.start) } : { dateTime: iso(input.start) };
  const end = allDay ? { date: date(input.end) } : { dateTime: iso(input.end) };
  if (String(end.date ?? end.dateTime) <= String(start.date ?? start.dateTime)) throw new RequestError(400, "calendar_invalid_range");
  if (input.recurrence && !/^RRULE:FREQ=WEEKLY;COUNT=([2-9]|[1-4][0-9]|5[0-2])$/.test(String(input.recurrence))) throw new RequestError(400, "calendar_invalid_recurrence");
  const recurrence = input.recurrence ? [String(input.recurrence)] : undefined;
  if (recurrence && !allDay) {
    const timeZone = typeof input.timeZone === "string" ? input.timeZone : "UTC";
    try { new Intl.DateTimeFormat("en-US", { timeZone }); } catch { throw new RequestError(400, "calendar_invalid_date"); }
    Object.assign(start, { timeZone }); Object.assign(end, { timeZone });
  }
  return { summary: title, description: typeof input.description === "string" ? input.description.slice(0, 3000) : "", start, end, recurrence };
}

Deno.serve(async req => {
  const parsed = new URL(req.url);
  if (req.method === "GET" && parsed.pathname.endsWith("/callback")) return callback(parsed);
  const origin = req.headers.get("Origin") || production;
  const cors = { "Access-Control-Allow-Origin": origins.has(origin) ? origin : production,
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  const respond = (body: unknown, status = 200) => Response.json(body, { status, headers: { ...cors, "Cache-Control": "no-store" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST" || !origins.has(origin)) return respond({ code: "calendar_invalid_request" }, 405);
  try {
    const header = req.headers.get("Authorization");
    if (!header?.startsWith("Bearer ")) throw new RequestError(401, "calendar_sign_in");
    const auth = createClient(url, anon, { auth: { persistSession: false } });
    const { data: { user } } = await auth.auth.getUser(header.slice(7));
    if (!user) throw new RequestError(401, "calendar_sign_in");
    const raw = await req.text();
    if (raw.length > 64_000) throw new RequestError(400, "calendar_invalid_input");
    const input = JSON.parse(raw);
    const row = await connection(user.id);
    const ready = configured();
    if (input.action === "status") {
      const scopes = row && ready ? (await unseal(row)).scopes : [];
      const { data: links, error } = row
        ? await db.from("google_calendar_event_links").select("event_id,calendar_id,synced_at").eq("user_id", user.id)
        : { data: [], error: null };
      if (error) throw new RequestError(503, "calendar_storage_unavailable");
      return respond({ configured: ready, connected: Boolean(row), account: row?.account_label ?? null,
        preferences: row?.preferences ?? null, canWrite: scopes.includes(WRITE_SCOPE),
        readPermission: READ_SCOPES.every(scope => scopes.includes(scope)), links });
    }
    if (input.action === "disconnect") {
      if (row) {
        const { error } = await db.from("google_calendar_connections").delete().eq("user_id", user.id);
        if (error) throw new RequestError(503, "calendar_storage_unavailable");
        if (ready) {
          try {
            const tokens = await unseal(row);
            await requestJson("https://oauth2.googleapis.com/revoke", { method: "POST", body: new URLSearchParams({ token: tokens.refresh }) });
          } catch { /* local access has already been removed */ }
        }
      }
      await db.from("google_calendar_oauth_states").delete().eq("user_id", user.id);
      return respond({ connected: false });
    }
    if (!ready) throw new RequestError(503, "calendar_not_configured");
    if (input.action === "connect") {
      await clientKey();
      const state = random();
      const verifier = random();
      const browserKey = random();
      await db.from("google_calendar_oauth_states").delete().lt("expires_at", new Date().toISOString());
      const { error } = await db.from("google_calendar_oauth_states").insert({ digest: await hash(state), verifier: verifier + "." + await hash(browserKey), user_id: user.id,
        expires_at: new Date(Date.now() + 10 * 60_000).toISOString(), return_origin: origin });
      if (error) throw new RequestError(503, "calendar_storage_unavailable");
      const query = new URLSearchParams({ client_id: clientId()!, redirect_uri: redirectUri, response_type: "code", access_type: "offline",
        prompt: "consent", include_granted_scopes: "true", state, code_challenge: base64url(await digest(verifier)), code_challenge_method: "S256",
        scope: [...READ_SCOPES, ...(input.write === true ? [WRITE_SCOPE] : [])].join(" ") });
      return respond({ authorizationUrl: "https://accounts.google.com/o/oauth2/v2/auth?" + query, browserKey });
    }
    if (input.action === "finish") {
      await finish(user.id, origin, input);
      return respond({ connected: true });
    }
    if (!row) throw new RequestError(409, "calendar_not_connected");
    const tokens = await activeTokens(row);
    const prefs = row.preferences;
    if (input.action === "list") return respond({ calendars: await listCalendars(tokens) });
    if (input.action === "preferences") {
      const calendars = await listCalendars(tokens);
      const selected = Array.isArray(input.selected) ? [...new Set(input.selected.filter((id: unknown) => calendars.some(calendar => calendar.id === id)))].slice(0, 12) : [];
      const destination = calendars.some(calendar => calendar.id === input.destination && calendar.accessRole === "owner") ? input.destination : null;
      const next = { selected, destination, busyOnly: input.busyOnly === true };
      const { error } = await db.from("google_calendar_connections").update({ preferences: next }).eq("user_id", user.id);
      if (error) throw new RequestError(503, "calendar_storage_unavailable");
      return respond({ preferences: next });
    }
    if (input.action === "events") {
      if (!tokens.scopes.includes(READ_SCOPES[1])) throw new RequestError(403, "calendar_permission");
      const min = iso(input.start);
      const max = iso(input.end);
      if (max <= min || Date.parse(max) - Date.parse(min) > 62 * 86_400_000) throw new RequestError(400, "calendar_invalid_range");
      const calendars = (await listCalendars(tokens)).filter(item => prefs.selected.includes(item.id));
      const { data: links, error } = await db.from("google_calendar_event_links").select("calendar_id,google_event_id,event_id").eq("user_id", user.id);
      if (error) throw new RequestError(503, "calendar_storage_unavailable");
      const pages = await Promise.allSettled(calendars.map(async calendar => {
        const events = [];
        let page = "";
        do {
          const params = new URLSearchParams({ timeMin: min, timeMax: max, singleEvents: "true", orderBy: "startTime", showDeleted: "false", maxResults: "250",
            fields: "nextPageToken,items(id,summary,start,end,status,visibility,etag,recurringEventId)" });
          if (page) params.set("pageToken", page);
          const { body } = await google("/calendars/" + encodeURIComponent(calendar.id) + "/events?" + params, tokens.access);
          events.push(...(body.items || []).filter((event: Record<string, unknown>) => event.status !== "cancelled").map((event: {
            id: string; summary?: string; start: { dateTime?: string; date?: string }; end: { dateTime?: string; date?: string };
            visibility?: string; etag?: string; recurringEventId?: string;
          }) => {
            const hideTitle = prefs.busyOnly || calendar.accessRole === "freeBusyReader" || event.visibility === "private";
            return { id: event.id, calendarId: calendar.id, calendarName: calendar.summary, title: hideTitle ? "Busy" : event.summary || "Busy",
              start: event.start?.dateTime || event.start?.date, end: event.end?.dateTime || event.end?.date, allDay: Boolean(event.start?.date),
              etag: event.etag, recurring: Boolean(event.recurringEventId), writable: !hideTitle && !event.recurringEventId && calendar.accessRole === "owner" && tokens.scopes.includes(WRITE_SCOPE),
              localId: links?.find(link => link.calendar_id === calendar.id && link.google_event_id === (event.recurringEventId || event.id))?.event_id ?? null };
          }));
          page = body.nextPageToken || "";
        } while (page && events.length < 2500);
        return events;
      }));
      if (pages.length && pages.every(result => result.status === "rejected") && pages[0].status === "rejected") throw pages[0].reason;
      return respond({ events: pages.flatMap(result => result.status === "fulfilled" ? result.value : []), incomplete: pages.some(result => result.status === "rejected") });
    }
    if (!["create", "update", "delete"].includes(input.action)) throw new RequestError(400, "calendar_invalid_request");
    if (!tokens.scopes.includes(WRITE_SCOPE)) throw new RequestError(403, "calendar_write_permission");
    const localId = input.localId == null ? null : uuid(input.localId);
    let linked = null;
    if (localId) {
      const { data: owned, error } = await db.from("calendar_events").select("id,event_type,metadata").eq("user_id", user.id).eq("id", localId).maybeSingle();
      if (error || !owned || owned.metadata?.type === "notes") throw new RequestError(404, "calendar_event_missing");
      const { data, error: linkError } = await db.from("google_calendar_event_links").select("*").eq("event_id", localId).eq("user_id", user.id).maybeSingle();
      if (linkError) throw new RequestError(503, "calendar_storage_unavailable");
      linked = data;
    }
    const calendarId = stringId(linked?.calendar_id || input.calendarId || prefs.destination);
    const calendars = await listCalendars(tokens);
    if (!calendars.some(calendar => calendar.id === calendarId && calendar.accessRole === "owner")) throw new RequestError(403, "calendar_permission");
    const path = "/calendars/" + encodeURIComponent(calendarId) + "/events";
    if (input.action === "delete") {
      if (input.confirm !== true || localId && !linked) throw new RequestError(400, "calendar_confirm_delete");
      await google(path + "/" + encodeURIComponent(stringId(linked?.google_event_id || input.eventId)), tokens.access,
        { method: "DELETE", headers: { "If-Match": stringId(linked?.etag || input.etag) } }, [404, 410]);
      if (linked) await db.from("google_calendar_event_links").delete().eq("event_id", localId).eq("user_id", user.id);
      return respond({ deleted: true });
    }
    const body = eventPayload(input.event ?? {});
    let result;
    if (linked || input.action === "update") {
      if (localId && !linked) throw new RequestError(409, "calendar_link_missing");
      result = await google(path + "/" + encodeURIComponent(stringId(linked?.google_event_id || input.eventId)), tokens.access, {
        method: "PATCH", headers: { "If-Match": stringId(linked?.etag || input.etag) }, body: JSON.stringify(body),
      });
    } else {
      const id = await hash(user.id + ":" + calendarId + ":" + (localId || uuid(input.requestId)));
      result = await google(path, tokens.access, { method: "POST", body: JSON.stringify({ ...body, id, extendedProperties: { private: { parsetRequest: id } } }) }, [409]);
      if (result.status === 409) {
        result = await google(path + "/" + id, tokens.access);
        if (!matchesCalendarRequest(result.body.extendedProperties?.private, id)) throw new RequestError(409, "calendar_version_conflict");
      }
    }
    if (localId) {
      const { error } = await db.from("google_calendar_event_links").upsert({ event_id: localId, user_id: user.id, calendar_id: calendarId,
        google_event_id: result.body.id, etag: result.body.etag, synced_at: new Date().toISOString() });
      if (error) throw new RequestError(503, "calendar_storage_unavailable");
    }
    return respond({ id: result.body.id, etag: result.body.etag });
  } catch (error) {
    if (error instanceof RequestError) return respond({ code: error.code }, error.status);
    if (error instanceof SyntaxError) return respond({ code: "calendar_invalid_input" }, 400);
    return respond({ code: "calendar_provider_unavailable" }, 502);
  }
});
