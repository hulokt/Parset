/**
 * Single POST entry point for all chat actions (inbox, messages, groups, etc.).
 * Body: { action: string, payload: object }. Auth is required for every action.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  authenticateRequest,
  ChatError,
  jsonResponse,
  parseJsonBody,
  trimText,
} from "../_shared/chat.ts";
import { dispatchChatAction } from "../_shared/chatApiActions.ts";

Deno.serve(async (req: Request) => {
  const auth = await authenticateRequest(req);
  if (auth instanceof Response) return auth;
  const { corsHeaders } = auth;

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders);
  }

  const body = await parseJsonBody(req);
  const action = trimText(body.action);
  const payload = (body.payload && typeof body.payload === "object" && !Array.isArray(body.payload))
    ? body.payload as Record<string, unknown>
    : {};

  if (!action) {
    return jsonResponse({ error: "action is required" }, 400, corsHeaders);
  }

  try {
    const result = await dispatchChatAction(auth, action, payload);
    return jsonResponse(result, 200, corsHeaders);
  // Map thrown errors to HTTP status without leaking internals.
  } catch (e) {
    const message = e instanceof Error ? e.message : "Request failed";
    const status = e instanceof ChatError ? e.status
      : message === "Forbidden" ? 403
      : message.includes("not found") || message.includes("Not found") ? 404
      : message.includes("required") || message.includes("Invalid") || message.includes("expired") ? 400
      : 500;
    return jsonResponse({ error: message }, status, corsHeaders);
  }
});
