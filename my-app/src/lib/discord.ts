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

/** Send a rich embed to a Discord channel. False when Discord did not take it. */
async function sendEmbed(webhookUrl: string, embed: Record<string, unknown>, timeoutMs = 5000): Promise<boolean> {
  if (!webhookUrl) return false;
  // ponytail: validate webhook URL is HTTPS Discord endpoint
  if (!webhookUrl.startsWith("https://discord.com/api/webhooks/")) {
    logger.warn("[discord] the webhook must be a HTTPS Discord webhook URL")
    return false
  }
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    })
    if (!res.ok) {
      logger.warn(`[discord] webhook HTTP ${res.status}`)
    }
    return res.ok
  } catch (err) {
    logger.warn("[discord] webhook failed:", err);
    return false;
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

  return sendEmbed(WEBHOOK_URL, {
    title: "📅 New Event Created",
    description: `**${opts.title}**\n${dateStr}`,
    color: 0x2563eb,
    url: opts.eventUrl,
    timestamp: new Date().toISOString(),
  });
}

/** A new trust marker: title and type only, never who received it. */
export function notifyMarkerIssued(opts: { title: string; type: string }) {
  return sendEmbed(WEBHOOK_URL, {
    title: "🏅 Trust Marker Issued",
    description: `**${opts.title}**`,
    color: 0x6744b4,
    fields: [{ name: "Type", value: opts.type, inline: true }],
    timestamp: new Date().toISOString(),
  });
}

/**
 * A /report from Discord, to the moderators' private channel. The text is never logged.
 * wait=true makes Discord say whether the message was really posted.
 */
export function sendReport(opts: { text: string; userId: string; username: string }) {
  const webhookUrl = process.env.DISCORD_MODLOG_WEBHOOK_URL ?? "";
  return sendEmbed(
    webhookUrl && `${webhookUrl}${webhookUrl.includes("?") ? "&" : "?"}wait=true`,
    {
      title: "New report",
      description: opts.text,
      color: 0xdc143c,
      fields: [{ name: "From", value: `<@${opts.userId}> (${opts.username})` }],
      timestamp: new Date().toISOString(),
    },
    2000,
  );
}
