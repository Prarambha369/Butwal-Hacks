# `report` Edge Function

Takes "Report a problem" submissions and crash reports from www, the calendar
and the app, and posts them to Slack. It runs on Supabase, so it works while
the app on Vercel is paused.

| Step | Detail |
|------|--------|
| CORS | www, calendar and app origins, plus `CONTACT_ALLOWED_ORIGINS` |
| Input | what went wrong (3 to 2000 characters), optional email, page address, browser, screen size; body up to 16 KB; hidden `website` honeypot |
| Cleaning | query strings, hashes, tokens, claim links and email addresses are removed from the page address and text; Slack formatting is escaped and `@channel/@here/@everyone` defused |
| Limits | 5 reports, or 10 crashes, per 10 minutes per salted hash of the IP; one message per distinct crash per hour; 20 crash messages per hour in total |
| Delivery | `SLACK_WEBHOOK_URL`; if unset or failing, an email through Resend to `SLACK_EMAIL_CHANNEL` |
| Result | `200` only when one of those accepted it; `502` when both failed; `503` when neither is set |

Nothing is stored except the hashed rate-limit keys
(`contact_rate_limit_hit`, migration `154`), removed after a day. No member
identity is recorded.

## Secrets and deploy

Secrets are shared with [`contact`](../contact/README.md): `SLACK_WEBHOOK_URL`,
`SLACK_EMAIL_CHANNEL`, `RESEND_API_KEY`, `CONTACT_IP_SALT`.

```bash
supabase functions deploy report --no-verify-jwt --project-ref ieagwnhsgjtbqlwptgei
```
