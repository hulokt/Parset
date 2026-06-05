import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  authenticateRequest,
  createAblyTokenRequest,
  getActiveConversationIds,
  isActiveMember,
  jsonResponse,
  parseJsonBody,
} from "../_shared/chat.ts";

Deno.serve(async (req: Request) => {
  const auth = await authenticateRequest(req);
  if (auth instanceof Response) return auth;
  const { user, admin, corsHeaders } = auth;

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders);
  }

  const body = await parseJsonBody(req);
  const conversationIds = await getActiveConversationIds(admin, user.id);
  const requestedId = typeof body.conversation_id === "string"
    ? body.conversation_id.trim()
    : "";

  if (requestedId) {
    const member = await isActiveMember(admin, requestedId, user.id);
    if (!member) {
      return jsonResponse({ error: "Not a member of this conversation" }, 403, corsHeaders);
    }
    if (!conversationIds.includes(requestedId)) {
      conversationIds.push(requestedId);
    }
  }

  const tokenRequest = await createAblyTokenRequest(user.id, conversationIds);
  if (!tokenRequest) {
    return jsonResponse({ error: "Ably not configured" }, 500, corsHeaders);
  }

  return jsonResponse({ tokenRequest }, 200, corsHeaders);
});
