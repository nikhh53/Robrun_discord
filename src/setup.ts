// Einmal-Skript: legt Rollen, Kategorien, Kanäle und Rechte an, die es noch nicht gibt. Vorhandenes bleibt unangetastet.
// Start: docker compose ... run --rm bot node dist/setup.js [--dry]
import { ChannelType, Client, GatewayIntentBits, GuildDefaultMessageNotifications, GuildVerificationLevel, type Guild, type Role } from "discord.js";
import { loadConfig } from "./config.js";
import { CATEGORIES, channelOverwrites, categoryOverwrites, ROLES, type Overwrite, type RoleKey } from "./structure.js";

const dry = process.argv.includes("--dry");
const config = loadConfig();
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
await client.login(config.token);
const guild = await client.guilds.fetch(config.guildId);
await guild.roles.fetch();
const channels = await guild.channels.fetch();
const botId = client.user?.id ?? "";

const say = (verb: string, what: string) => console.info(`${dry ? "[Probelauf] " : ""}${verb}: ${what}`);

async function ensureRole(key: RoleKey): Promise<Role | null> {
  const spec = ROLES.find((role) => role.key === key);
  if (!spec) throw new Error(`Rolle ${key} fehlt in der Struktur`);
  const configured = key === "leitung" ? config.adminRoleId : key === "mitglied" ? config.memberRoleId : null;
  const existing = (configured ? guild.roles.cache.get(configured) : undefined) ?? guild.roles.cache.find((role) => role.name.toLowerCase() === spec.name.toLowerCase());
  if (existing) {
    say("vorhanden", `Rolle ${existing.name}`);
    return existing;
  }
  say("neu", `Rolle ${spec.name}`);
  return dry ? null : guild.roles.create({ name: spec.name, permissions: spec.permissions, mentionable: spec.mentionable, reason: "Clan-Struktur" });
}

const roles = new Map<RoleKey, Role | null>();
for (const spec of ROLES) roles.set(spec.key, await ensureRole(spec.key));

function resolve(overwrites: Overwrite[]) {
  return overwrites.flatMap((overwrite) => {
    const id = overwrite.who === "everyone" ? guild.roles.everyone.id : overwrite.who === "bot" ? botId : roles.get(overwrite.who)?.id;
    return id ? [{ id, allow: overwrite.allow, deny: overwrite.deny }] : [];
  });
}

const find = (name: string, type: ChannelType, parentId: string | null) =>
  channels.find((channel) => channel !== null && channel.type === type && channel.name.toLowerCase() === name.toLowerCase().replace(/ /g, "-") && channel.parentId === parentId)
  ?? channels.find((channel) => channel !== null && channel.type === type && channel.name.toLowerCase() === name.toLowerCase() && channel.parentId === parentId);

for (const category of CATEGORIES) {
  let parent = find(category.name, ChannelType.GuildCategory, null);
  if (parent) say("vorhanden", `Kategorie ${category.name}`);
  else {
    say("neu", `Kategorie ${category.name}`);
    if (!dry) parent = await guild.channels.create({ name: category.name, type: ChannelType.GuildCategory, permissionOverwrites: resolve(categoryOverwrites(category)), reason: "Clan-Struktur" });
  }
  for (const channel of category.channels) {
    const type = channel.kind === "text" ? ChannelType.GuildText : ChannelType.GuildVoice;
    if (find(channel.name, type, parent?.id ?? null)) {
      say("vorhanden", `Kanal ${channel.name}`);
      continue;
    }
    say("neu", `Kanal ${channel.name}`);
    if (!dry && parent) await guild.channels.create({ name: channel.name, type, parent: parent.id, permissionOverwrites: resolve(channelOverwrites(category, channel)), reason: "Clan-Struktur" });
  }
}

async function tuneServer(target: Guild) {
  say("setze", "Verifizierung auf mittel und Benachrichtigungen auf nur @Erwähnungen");
  if (dry) return;
  await target.setVerificationLevel(GuildVerificationLevel.Medium, "Clan-Struktur");
  await target.setDefaultMessageNotifications(GuildDefaultMessageNotifications.OnlyMentions, "Clan-Struktur");
}
await tuneServer(guild);

const leitung = roles.get("leitung");
const mitglied = roles.get("mitglied");
console.info("\nFür die .env.production:");
console.info(`ADMIN_ROLE_ID=${leitung?.id ?? "(wird beim echten Lauf angelegt)"}`);
console.info(`MEMBER_ROLE_ID=${mitglied?.id ?? "(wird beim echten Lauf angelegt)"}`);
await client.destroy();
