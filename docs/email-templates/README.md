# RENOVA transactional email templates

Croatian, responsive Supabase Auth email templates using RENOVA's dark-green/lime visual identity.

## Files
- `supabase/templates/confirmation.html` — signup confirmation
- `supabase/templates/recovery.html` — password recovery
- `supabase/templates/email_change.html` — email address change
- `supabase/templates/magic_link.html` — passwordless sign-in
- `supabase/templates/invite.html` — account invitation

All templates use Supabase's `{{ .ConfirmationURL }}` so the action URL continues to honor the `emailRedirectTo` configured by the application. The signup confirmation also uses `{{ .Data.full_name }}` with a fallback to `{{ .Email }}`.

## Apply in Supabase
These files are source-controlled templates; adding them to the repository does **not** automatically change hosted Auth emails.

In Supabase Dashboard → Authentication → Email Templates, copy each file into its matching template and set a Croatian subject:
- Confirm signup: `Potvrdi svoju e-mail adresu za RENOVA-u`
- Reset password: `Postavi novu RENOVA lozinku`
- Change email address: `Potvrdi promjenu e-mail adrese — RENOVA`
- Magic link: `Tvoja sigurna poveznica za prijavu u RENOVA-u`
- Invite user: `Poziv u RENOVA-u`

Before enabling these for production:
1. Purchase and connect the RENOVA domain.
2. Verify the sending domain with Resend (SPF and DKIM; publish a DMARC policy).
3. Configure Supabase Auth custom SMTP with Resend credentials, stored only in the Supabase dashboard/secrets.
4. Add the exact production callback URL to Supabase Auth URL Configuration → Redirect URLs. Keep the local development and preview URLs only if they are still needed.
5. Test signup confirmation and password recovery end-to-end using dedicated test accounts.
6. Confirm the From name and address, e.g. `RENOVA <pozdrav@your-domain>`, after the domain is verified.

Do not paste SMTP/API secrets into this repository or into chat. Do not send live customer email as a test.

## Current application callback contract
- Signup sets `emailRedirectTo` to `/auth/callback?next=...`.
- Password recovery sets `redirectTo` to `/auth/callback?next=/reset-lozinke`.
- The callback exchanges Supabase PKCE `code` using `exchangeCodeForSession`.
- Recovery then lands on `/reset-lozinke`, where the user sets a new password.

The preview host is protected/noindex and must not be used as the permanent public sender or canonical site URL.
