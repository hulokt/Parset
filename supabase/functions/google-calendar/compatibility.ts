import { webOrigin } from "../_shared/webOrigin.js";

/** Current secrets take precedence during the rollout. Never combine old and new allowlists. */
export function calendarOrigins(get: (key: string) => string | undefined) {
  const production = new URL(get("PARSET_WEB_ORIGIN") || get("PESCO_WEB_ORIGIN") || webOrigin).origin;
  const development = get("PARSET_CALENDAR_DEVELOPMENT_ORIGINS") ?? get("PESCO_CALENDAR_DEVELOPMENT_ORIGINS") ?? "";
  const origins = new Set([production, ...development.split(",").map(value => value.trim()).filter(Boolean)]);
  return { production, origins };
}

// Google may return an event created before the rename when retrying a request.
export function matchesCalendarRequest(properties: Record<string, string> | undefined, id: string) {
  return (properties?.parsetRequest ?? properties?.pescoRequest) === id;
}
