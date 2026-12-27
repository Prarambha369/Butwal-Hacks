import { createPublicKey, verify } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendReport } from "@/lib/discord";
import { answerFor, CONDUCT_EMAIL, REPORT_MAX_LENGTH } from "@/lib/discord-commands";
import { withRateLimit } from "@/lib/rate-limiter";
import { WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS } from "@/lib/webhook-signature";

/**
 * POST /api/discord/interactions: Discord calls this for every slash command.
 * https://docs.discord.com/developers/interactions/receiving-and-responding
 *
 * The signature is the only way in. There is no session, and nothing is stored.
 */

const PING = 1;
const COMMAND = 2;
const FORM_SENT = 5;

const interactionSchema = z.object({
  type: z.number(),
  member: z.object({ user: z.object({ id: z.string(), username: z.string() }) }).optional(),
  data: z
    .object({
      name: z.string().optional(),
      options: z.array(z.object({ value: z.unknown() })).optional(),
      components: z.array(z.object({ component: z.object({ value: z.string() }).optional() })).optional(),
    })
    .optional(),
});

function isFromDiscord(req: NextRequest, rawBody: string, publicKey: string): boolean {
  const signature = req.headers.get("x-signature-ed25519") ?? "";
  const timestamp = req.headers.get("x-signature-timestamp") ?? "";
  if (!/^[0-9a-f]{128}$/i.test(signature) || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > WEBHOOK_TIMESTAMP_TOLERANCE_SECONDS) return false;
  const key = createPublicKey({
    key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(publicKey, "hex").toString("base64url") },
    format: "jwk",
  });
  return verify(null, Buffer.from(timestamp + rawBody), key, Buffer.from(signature, "hex"));
}

/** A message only the person who used the command can see, and that can never ping anyone. */
function reply(content: string) {
  return NextResponse.json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } });
}

function reportForm() {
  return NextResponse.json({
    type: 9,
    data: {
      custom_id: "report",
      title: "Report a problem to the moderators",
      components: [
        {
          type: 10, // plain text
          content: `The moderators will see your Discord name and what you write here. You can also write to ${CONDUCT_EMAIL}.`,
        },
        {
          type: 18, // label
          label: "What happened?",
          description: "Say who, where and when, if you can.",
          component: { type: 4, custom_id: "text", style: 2, required: true, max_length: REPORT_MAX_LENGTH },
        },
      ],
    },
  });
}

// Discord calls from a few shared addresses, so only /report is limited, per person and not per address.
// shortcut: Discord waits 3 seconds, and the limiter plus the 2-second send can pass that when both are slow; defer the reply if it happens.
async function handleReport(req: NextRequest, text: string, user: { id: string; username: string }) {
  const limited = withRateLimit(
    async (_req: NextRequest) =>
      reply(
        (await sendReport({ text, userId: user.id, username: user.username }))
          ? "Thank you. The moderators have your report."
          : `Your report was not sent. Please write to ${CONDUCT_EMAIL}. Here is your text, so you can copy it:\n\n${text}`,
      ),
    "sensitive",
    async () => `discord:${user.id}`,
  );
  const res = await limited(req);
  return res.status === 429
    ? reply(`You sent several reports in the last minute, so this one was not sent. Wait a minute and try again, or write to ${CONDUCT_EMAIL}. Here is your text, so you can copy it:\n\n${text}`)
    : res;
}

export async function POST(req: NextRequest) {
  const publicKey = process.env.DISCORD_PUBLIC_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(publicKey)) {
    return NextResponse.json({ error: "Discord commands are not set up" }, { status: 503 });
  }
  const rawBody = await req.text();
  if (!isFromDiscord(req, rawBody, publicKey)) {
    return NextResponse.json({ error: "Invalid request signature" }, { status: 401 });
  }

  const parsed = interactionSchema.safeParse(JSON.parse(rawBody));
  if (!parsed.success) return NextResponse.json({ error: "Unknown interaction" }, { status: 400 });
  const { type, data, member } = parsed.data;

  if (type === PING) return NextResponse.json({ type: 1 });

  if (type === COMMAND) {
    if (data?.name === "report") {
      return process.env.DISCORD_MODLOG_WEBHOOK_URL
        ? reportForm()
        : reply(`Reports from Discord are not open yet. Please write to ${CONDUCT_EMAIL}.`);
    }
    const option = data?.options?.[0]?.value;
    return reply(
      answerFor(data?.name, typeof option === "string" ? option : undefined) ??
        "I have no answer for that. Write to contact@butwalhacks.com and a person will help you.",
    );
  }

  if (type === FORM_SENT && member) {
    const text = data?.components?.find((c) => c.component)?.component?.value.trim() ?? "";
    if (!text || text.length > REPORT_MAX_LENGTH) {
      return reply(`Please write between 1 and ${REPORT_MAX_LENGTH} characters, or write to ${CONDUCT_EMAIL}.`);
    }
    return handleReport(req, text, member.user);
  }

  return NextResponse.json({ error: "Unknown interaction" }, { status: 400 });
}
