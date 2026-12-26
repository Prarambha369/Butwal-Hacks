/**
 * Discord notification helpers — community channel (everyone).
 *
 * Channel split: Discord is for the whole community (event + marker
 * announcements); the core team (maintainers) coordinates on Slack.
 * Do not "disable Discord because team uses Slack" — they serve
 * different audiences.
 *
 * ponytail: direct fetch() to Discord webhooks, no bot library needed.
 * Each function is a fire-and-forget POST — failures are logged, never thrown.
 */

import { logger } from "@/lib/logger";

const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL ?? "";

/** Send a rich embed to the configured Discord channel. */
async function sendEmbed(embed: Record<string, unknown>) {
  if (!WEBHOOK_URL) return;
  // ponytail: validate webhook URL is HTTPS Discord endpoint
  if (!WEBHOOK_URL.startsWith("https://discord.com/api/webhooks/")) {
    logger.warn("[discord] DISCORD_WEBHOOK_URL must be a HTTPS Discord webhook URL")
    return
  }
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed] }),
      signal: AbortSignal.timeout(5000),
      redirect: "error",
    })
    if (!res.ok) {
      logger.warn(`[discord] webhook HTTP ${res.status}`)
    }
  } catch (err) {
    logger.warn("[discord] webhook failed:", err);
  }
}

/** A new event: title, date and link. No organiser name, because profiles are private. */
export function notifyEventCreated(opts: { title: string; startDate: string; eventUrl: string }) {
  const dateStr = new Date(opts.startDate).toLocaleDateString("en-US", {
    timeZone: "Asia/Kathmandu",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return sendEmbed({
    title: "📅 New Event Created",
    description: `**${opts.title}**\n${dateStr}`,
    color: 0x2563eb,
    url: opts.eventUrl,
    timestamp: new Date().toISOString(),
  });
}

/** A new trust marker: title and type only, never who received it. */
export function notifyMarkerIssued(opts: { title: string; type: string }) {
  return sendEmbed({
    title: "🏅 Trust Marker Issued",
    description: `**${opts.title}**`,
    color: 0x6744b4,
    fields: [{ name: "Type", value: opts.type, inline: true }],
    timestamp: new Date().toISOString(),
  });
}
