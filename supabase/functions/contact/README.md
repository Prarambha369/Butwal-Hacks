# `contact` Edge Function

Delivers the www.butwalhacks.com/contact form: validates the message, emails
it to the team through Resend, and posts a short notice to Slack.

The marketing site is a static export on Cloudflare Pages, so the old Next.js
route (`my-app/src/app/api/contact/route.ts`, added in `41e77e1`) never runs
there. This function is that route's logic on Supabase's free Edge Functions.

## Behaviour

| Step | Detail |
|------|--------|
| CORS | `https://www.butwalhacks.com` only, plus any origins in `CONTACT_ALLOWED_ORIGINS`. Other origins get `403` |
| Validation | name 2–100, email ≤254, subject 3–150, message 10–5000 characters; body ≤16 KB; control and bidi characters stripped |
| Honeypot | a hidden `website` field; if filled, the function answers `200` and sends nothing |
| Rate limit | 5 messages per 10 minutes per salted SHA-256 of the caller IP (`contact_rate_limit_hit`, migration `154`). Fails open |
| Email | Resend, to `CONTACT_TO` (or `CONTACT_EMAIL`), from `CONTACT_FROM`, `reply_to` = the visitor. Plain text plus escaped HTML |
| Slack | as in the old Vercel setup, a separate plain-text Resend email to the channel's "email to channel" address (`SLACK_EMAIL_CHANNEL`). Optionally also an incoming webhook (`SLACK_WEBHOOK_URL`). Both carry name, email, subject, first 300 characters and a timestamp, with `@channel/@here/@everyone` defused (and `&`, `<`, `>` escaped for the webhook) |
| Result | `200` when the email was accepted (both Slack paths are best effort); `502` when Resend failed; `503` when `RESEND_API_KEY` is unset |

Nothing is stored except the rate-limit hash, which is pruned after a day.
Logs carry status codes and the topic only, never names, addresses or text.

## Secrets

Set on the Supabase project (Dashboard → Edge Functions → Secrets, or the CLI).
`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided automatically.

| Name | Required | Value |
|------|----------|-------|
| `RESEND_API_KEY` | yes | Resend API key with sending access to `mail.butwalhacks.com` |
| `SLACK_EMAIL_CHANNEL` | no | Slack "email to channel" address (old setup). Gets a plain-text copy via Resend |
| `SLACK_WEBHOOK_URL` | no | Slack incoming-webhook URL, as an alternative or addition |
| `CONTACT_TO` | no | Recipient(s), comma-separated. Falls back to `CONTACT_EMAIL` (the old Vercel name), then `contact@butwalhacks.com` |
| `CONTACT_FROM` | no | Sender. Default `Butwal Hacks Contact <contact@mail.butwalhacks.com>` (verified in Resend) |
| `CONTACT_IP_SALT` | no | Random string for the IP hash. Falls back to the service-role key |
| `CONTACT_ALLOWED_ORIGINS` | no | Extra comma-separated origins, e.g. `http://localhost:3000` for testing |

```bash
supabase link --project-ref ieagwnhsgjtbqlwptgei
supabase secrets set RESEND_API_KEY=<resend key> \
  SLACK_EMAIL_CHANNEL=<slack email-to-channel address> \
  CONTACT_TO=contact@butwalhacks.com \
  CONTACT_IP_SALT="$(openssl rand -hex 32)"
# No manual `supabase db push`: the Deploy workflow applies migration 154 on merge to main.
supabase functions deploy contact --no-verify-jwt
```

`--no-verify-jwt` is required: the static site calls the function without a
Supabase session.

## Local test

```bash
cat > /tmp/contact.env <<'EOF'
RESEND_API_KEY=re_test_dummy
CONTACT_ALLOWED_ORIGINS=http://localhost:3000
EOF
supabase functions serve contact --no-verify-jwt --env-file /tmp/contact.env
# In my-app/.env.local:
# NEXT_PUBLIC_CONTACT_ENDPOINT=http://127.0.0.1:54321/functions/v1/contact
```

`next dev` adds `http://127.0.0.1:54321` and `http://localhost:54321` to the
CSP `connect-src` (development only, `src/lib/csp.ts`), so the browser can
reach the local function. Production and static builds are unchanged.

Unit tests: `my-app/src/lib/__tests__/contact-function.test.ts`.
