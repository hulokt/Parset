# Connect Parset to Google Calendar

Use the existing dedicated Web application OAuth client and rename its display label to **Parset Calendar**. Keep its client ID, client secret and callback URI so current connections continue to work. Leave the Task App Project OAuth client in place. The Calendar API is already enabled for the Google Cloud project used in this setup.

| Setting | Value |
| --- | --- |
| Local Vite origin | `http://localhost:5173` |
| Authorized JavaScript origins | Leave empty. Parset opens a server-generated authorization URL and exchanges the code in its Supabase Edge Function. |
| Authorized redirect URI | `https://cnlwpcdbzovrekmtukjr.supabase.co/functions/v1/google-calendar/callback` |
| Where redirect URI is set | `GOOGLE_CALENDAR_CALLBACK_URL`, or `SUPABASE_URL` + `/functions/v1/google-calendar/callback` in `supabase/functions/google-calendar/index.ts`. The same URI is sent in the authorization request and token exchange. |
| Local post-auth return | Google sends its code to the HTTPS callback, which forwards it to `http://localhost:5173/calendar#googleCalendar=finish&...`. The signed-in app then finishes the connection. A cancelled or unusable request returns with `?googleCalendar=denied` or `failed`. |
| Deployed function in the configured project | `https://cnlwpcdbzovrekmtukjr.supabase.co/functions/v1/google-calendar`. `supabase/config.toml` keeps gateway JWT verification off for this function only. |
| Local return allowlist | Set Edge secret `PARSET_CALENDAR_DEVELOPMENT_ORIGINS` to `http://localhost:5173` on the environment serving local OAuth tests. |
| Production return origin | Defaults to `https://parset.org` in [the shared site configuration](../supabase/functions/_shared/webOrigin.js). Google returns to `https://parset.org/calendar`, where the signed-in app finishes the connection. |
| Google Cloud credentials | Put the client ID in Edge secret `GOOGLE_CALENDAR_CLIENT_ID` and the client secret in Edge secret `GOOGLE_CALENDAR_CLIENT_SECRET`. |
| Encryption key | Store 32 random bytes encoded as standard Base64 in Edge secret `GOOGLE_CALENDAR_TOKEN_KEY`. Keep the same key for the lifetime of existing connections. |
| Browser environment | `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local` point to the chosen Supabase environment and its browser-safe key. No Google credential belongs in Vite. Restart Vite after changing frontend variables. |

For an isolated Supabase environment, register that environment’s HTTPS callback instead of the configured project’s URI. Deploy the `google-calendar` function with gateway JWT verification disabled so Google can call the callback without a Parset token. Its app actions independently verify the signed-in user. New hosted Edge secrets are picked up by function invocations without redeploying the source. Deploy the changed source separately to enable this update’s reconnect behavior. Keep the production environment’s allowlist restricted to its intended origins.

## How a connection is secured

1. `connect` (signed in) stores a hash of the state, the PKCE verifier and a hash of a random browser key, and returns the key to the tab that asked. The tab keeps it in `sessionStorage`.
2. The callback stores no tokens and does not contact Google. It shortens the request to two minutes and returns the code to the site in the URL fragment.
3. `finish` (signed in) requires the same user, the same origin and the browser key. It consumes the request before exchanging the code, so it works once.

A link forwarded to someone else cannot connect their calendar: their browser does not hold the key. Keep it this way when changing the flow. Tests are in `supabase/functions/google-calendar/oauth.test.js`.

## Upgrading an existing deployment

Set `PARSET_WEB_ORIGIN=https://parset.org` for production. A previously configured `PESCO_WEB_ORIGIN` overrides the code default if the new secret is missing. Use only the origin, without `/home`.

Copy any still-needed local origins from `PESCO_CALENDAR_DEVELOPMENT_ORIGINS` to `PARSET_CALENDAR_DEVELOPMENT_ORIGINS`. Keep the previous secrets during rollout. The function reads the new names first and uses the previous names as fallbacks. An explicitly empty new development list disables the fallback for that list. Verify sign-in, reconnect and event creation before retiring the previous secrets.

Keep the token key and stored connections unchanged. New events use the private Google property `parsetRequest`. Retries also recognize `pescoRequest` on older events.

## Google Auth Platform

1. Under **Audience**, choose **External** for accounts outside your Google Workspace organization. Use **Internal** only for an eligible Workspace deployment restricted to that organization.
2. During External testing, add the Google accounts you will authorize under **Test users**. Add the read scopes under **Data Access** and the write scope when offering event changes. Before public rollout, complete the applicable Google review and verification requirements. Testing-mode refresh tokens for these Calendar scopes can expire after seven days.
3. In **Clients**, select the dedicated Web application or create one for a new installation. Register the exact callback above. Use the ID and secret from this client together.
4. In **Branding**, set the consent screen name to **Parset**. Check the support address, approved domains, homepage and policy URLs against the confirmed production settings.

| OAuth scope | Purpose |
| --- | --- |
| `https://www.googleapis.com/auth/calendar.calendarlist.readonly` | List available calendars and determine eligible destinations. |
| `https://www.googleapis.com/auth/calendar.events.readonly` | Read visible timed, all-day, and recurring events from selected calendars. |
| `https://www.googleapis.com/auth/calendar.events.owned` | Optional incremental grant when enabling creation, updates or deletion on calendars the user owns. |

## Local test

1. Start `npm run dev -- --host localhost --port 5173 --strictPort`. Visit `http://localhost:5173`, sign in to Parset, and open **Calendar → Google Calendar**.
2. Select **Connect Google Calendar**, authorize with a listed test user, and check that you return to the local Calendar. Select a calendar with timed, all-day, and recurring events.
3. Enable event creation, choose an owned test calendar, and explicitly save a disposable test event to Google. Compare the dates in both apps, update it, and remove it with confirmation. Check that **Parset only** events and Daily notes stay local.
4. Use **Reconnect** with the same account. Verify that calendar selections are preserved. Disconnect, confirm external events disappear, then connect again. For refresh testing, use an expired access token in a provider fixture and verify a new access token is accepted with the retained refresh token.

| Error | Check |
| --- | --- |
| `redirect_uri_mismatch` | Register the exact URI from the outgoing authorization request on the same Web application client ID. Check the project reference, scheme, path, and trailing slash. |
| `access_denied` | Check test-user membership, consent, and Workspace administrator restrictions. |
| `invalid_grant` | Start a new consent flow. The authorization code is single-use. If the grant was revoked or the testing refresh token expired, reconnect. |
| Setup missing or return fails | Check the Edge secret names and encryption-key format. Confirm the local origin contains the exact hostname and port. Confirm the callback is reachable without a gateway JWT and that app actions still require the Parset session. |

[Google web server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server) · [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth) · [Create a Google OAuth client](https://developers.google.com/workspace/guides/create-credentials) · [Supabase Edge secrets](https://supabase.com/docs/guides/functions/secrets)

