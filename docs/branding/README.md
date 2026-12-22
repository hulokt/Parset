# Parset release checklist

## Publishing the name

- Deploy the frontend before the updated `quiz-ai-analysis` function. Current clients can read either coaching version tag. The function answers clients that omit `report_version` with the previous tag. Saved reports stay intact.
- Deploy `analytics-report-analysis` and `google-calendar` with the updated prompts and Calendar compatibility code. Follow the [Calendar setup guide](../google-calendar-setup.md) for the secret transition. Keep the Google client ID, token key and Supabase callback URI.
- Update the Supabase project display name, Google OAuth consent screen and client labels. Check the Auth email subjects, templates, sender name and support address in the hosting dashboards. For self-hosted Auth, check `SMTP_SENDER_NAME` and `SMTP_ADMIN_EMAIL`.
- Publish the verified support and privacy mailboxes on Contact and update the policy notice once the inboxes are ready.
- Keep the historical migration filenames, database records, storage paths and `satlog-auth` session key. The browser reads previous preferences and timing data and shares the quiz timer lock with older tabs.

## Launching on parset.org

The production origin is `https://parset.org`. Both [the root](https://parset.org/) and [the homepage route](https://parset.org/home) serve the landing page. Search and social metadata use the root as the canonical URL.

1. Configure DNS and the GitHub Pages custom domain for `parset.org`. Verify the certificate and enable HTTPS. Set up redirects from the former host while you control it. Preserve deep links and query strings.
2. Set the Supabase Auth Site URL to `https://parset.org`. Allow `https://parset.org/auth/callback` and `https://parset.org/reset-password`. Check the Google authorized domain, homepage and policy URLs. Keep the existing provider callbacks on Supabase.
3. Set the production Calendar secret `PARSET_WEB_ORIGIN=https://parset.org` if an older origin override exists. Deploy the functions that use [the shared origin](../../supabase/functions/_shared/webOrigin.js), including `chat-api` and `ably-token`, alongside the site change.
4. Test email confirmation, password reset, Google sign-in, Calendar reconnect, chat and both AI reports. Browser storage is scoped to an origin. Users switching hosts may need to sign in again. Finish in-progress logins and sync outstanding practice before moving traffic.

## Artwork

The supplied black, white and blue wordmarks live in `public/branding/Parset_logo_*.png`. The hero uses the full white wordmark. Navigation uses the compact black or white version, PDFs use black, and the 404 page and social preview use blue. The favicon, install icons and collapsed sidebar use the square symbol. The [previous artwork](previous/) stays outside the public build.

Run `node scripts/prepareBrandAssets.mjs` after replacing the source PNGs to regenerate the compact wordmarks and social preview. Use new asset URLs for cached files. Refresh product screenshots using the [fixture capture script](../redesign/fixture-shots.mjs) and [homepage export script](../redesign/home-images.mjs). Update the version in `Screen.jsx` when replacing screenshots.
