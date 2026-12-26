# Signup confirmation resend

The new route is server-gated by `RENOVA_SIGNUP_RESEND_ENABLED=true`. Leave this unset in production. The provider settings, SMTP credentials and email templates are not changed by this PR. No new service-role access is used.

The workflow starts a disposable Supabase CLI project and local Mailpit with an inert fixture. It runs the existing Next auth callback and tests the old failure route with flag off and the new UI route with flag on. The flow requests real local signup and resend through the installed SSR client with separate cookie jars; checks expiry, PKCE exchange, original route, replay and unknown address; it creates no external accounts or mail.

For future enablement, repeat in staging with approved inboxes, a verified sender, and known callback allowlist. Verify mobile email webviews, scanner behavior, bounce/limits, and the actual hosted GoTrue version. The UI affordance does not prevent scanners consuming native links. Keep templates work and OAuth deployment separate. Disable the flag to restore existing fallback. Unknown, already confirmed and rejected attempts show identical public guidance; the app does not force-confirm any account.
