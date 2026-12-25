// Supabase Edge Function: POST /functions/v1/report
// Deploy with --no-verify-jwt: the sites call it without a session.
// See supabase/functions/report/README.md.
import { handleReport, type ReportEnv } from "./handler.ts";

const ENV_KEYS: (keyof ReportEnv)[] = [
  "SLACK_WEBHOOK_URL",
  "SLACK_EMAIL_CHANNEL",
  "RESEND_API_KEY",
  "CONTACT_FROM",
  "CONTACT_ALLOWED_ORIGINS",
  "CONTACT_IP_SALT",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
];

function readEnv(): ReportEnv {
  const env: ReportEnv = {};
  for (const key of ENV_KEYS) env[key] = Deno.env.get(key) ?? undefined;
  return env;
}

Deno.serve((req) =>
  handleReport(req, {
    env: readEnv(),
    fetch,
    // Never log report text or addresses: status codes and kind only.
    log: (level, msg, extra) => console[level](`[report] ${msg}`, extra ?? ""),
  }),
);
