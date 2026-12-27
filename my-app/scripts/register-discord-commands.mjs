/**
 * Registers Mr. Ballu's slash commands (src/lib/discord-commands.ts) in one Discord server.
 * Run it once, and again after every change to the names, descriptions or questions:
 *
 *   DISCORD_APPLICATION_ID=… DISCORD_GUILD_ID=… DISCORD_BOT_TOKEN=… \
 *     node scripts/register-discord-commands.mjs
 *
 * Needs Node 22.18 or newer. A command with the same name is replaced; other commands are left alone.
 */
import { COMMANDS } from "../src/lib/discord-commands.ts";

const { DISCORD_APPLICATION_ID: app, DISCORD_GUILD_ID: guild, DISCORD_BOT_TOKEN: token } = process.env;
if (!app || !guild || !token) {
  console.error("Set DISCORD_APPLICATION_ID, DISCORD_GUILD_ID and DISCORD_BOT_TOKEN first.");
  process.exit(1);
}

for (const command of COMMANDS) {
  const res = await fetch(`https://discord.com/api/v10/applications/${app}/guilds/${guild}/commands`, {
    method: "POST",
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
  });
  if (!res.ok) {
    console.error(`/${command.name} failed: HTTP ${res.status} ${await res.text()}`);
    process.exit(1);
  }
  console.log(`/${command.name} registered`);
}
