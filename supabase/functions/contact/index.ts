// Supabase Edge Function: POST /functions/v1/contact
// Deploy with --no-verify-jwt: the static site calls it without a session.
// See supabase/functions/contact/README.md for secrets and deploy commands.
import { type ContactEnv, handleContact } from "./handler.ts";

const ENV_KEYS: (keyof ContactEnv)[] = [
  "RESEND_API_KEY",
  "SLACK_WEBHOOK_URL",
  "SLACK_EMAIL_CHANNEL",
  "CONTACT_TO",
  "CONTACT_EMAIL",
  "CONTACT_FROM",
  "CONTACT_ALLOWED_ORIGINS",
  "CONTACT_IP_SALT",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
];

function readEnv(): ContactEnv {
  const env: ContactEnv = {};
  for (const key of ENV_KEYS) env[key] = Deno.env.get(key) ?? undefined;
  return env;
}

Deno.serve((req) =>
  handleContact(req, {
    env: readEnv(),
    fetch,
    // Never log message bodies or addresses: status codes and topic only.
    log: (level, msg, extra) => console[level](`[contact] ${msg}`, extra ?? ""),
  }),
);
