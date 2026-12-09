// Einmal-Skript: legt Rollen, Kategorien, Kanäle und Rechte an, die es noch nicht gibt, und füllt #willkommen, #regeln und die Panels.
// Vorhandenes bleibt unangetastet.
// Start: docker compose ... run --rm bot node dist/setup.js [--dry]
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { ChannelType, Client, GatewayIntentBits, GuildDefaultMessageNotifications, GuildVerificationLevel, type Guild, type MessageEditOptions, type Role, type TextChannel } from "discord.js";
import { loadConfig } from "./config.js";
import { renderPanel } from "./render.js";
import { DEFAULT_SETTLEMENTS } from "./lists.js";
import { Store, type PanelKind } from "./store.js";
import { rulesMessage, welcomeMessage } from "./texts.js";
import { CATEGORIES, channelOverwrites, categoryOverwrites, ROLES, type ChannelSpec, type Overwrite, type RoleKey } from "./structure.js";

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

const textChannels = new Map<string, TextChannel>();

/** Vorhandene Kanäle: leeres Thema ergänzen, bei Embed-Kanälen das Schreibrecht der Leitung wegnehmen. Sonst bleibt alles, wie es ist. */
async function tidy(existing: TextChannel, spec: ChannelSpec) {
  if (spec.topic && !existing.topic) {
    say("Thema", `#${spec.name}`);
    if (!dry) await existing.setTopic(spec.topic, "Clan-Struktur");
  }
  if (spec.botOnly && !existing.permissionOverwrites.cache.get(guild.roles.everyone.id)?.deny.has("CreatePublicThreads")) {
    say("keine Threads", `#${spec.name}`);
    if (!dry) await existing.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: false, CreatePublicThreads: false, CreatePrivateThreads: false, SendMessagesInThreads: false }, { reason: "Clan-Struktur" });
  }
  const leitung = roles.get("leitung");
  if (spec.botOnly && leitung && existing.permissionOverwrites.cache.get(leitung.id)?.allow.has("SendMessages")) {
    say("nur Bot", `#${spec.name}`);
    if (!dry) await existing.permissionOverwrites.edit(leitung, { SendMessages: null }, { reason: "Clan-Struktur" });
  }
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
    const existing = find(channel.name, type, parent?.id ?? null);
    if (existing) {
      say("vorhanden", `Kanal ${channel.name}`);
      if (existing.type === ChannelType.GuildText) {
        textChannels.set(channel.name, existing);
        await tidy(existing, channel);
      }
      continue;
    }
    say("neu", `Kanal ${channel.name}`);
    if (!dry && parent) {
      const created = await guild.channels.create({ name: channel.name, type, parent: parent.id, ...(channel.topic ? { topic: channel.topic } : {}), permissionOverwrites: resolve(channelOverwrites(category, channel)), reason: "Clan-Struktur" });
      if (created.type === ChannelType.GuildText) textChannels.set(channel.name, created);
    }
  }
}

async function tuneServer(target: Guild) {
  say("setze", "Verifizierung auf mittel und Benachrichtigungen auf nur @Erwähnungen");
  if (dry) return;
  await target.setVerificationLevel(GuildVerificationLevel.Medium, "Clan-Struktur");
  await target.setDefaultMessageNotifications(GuildDefaultMessageNotifications.OnlyMentions, "Clan-Struktur");
}
await tuneServer(guild);

mkdirSync(dirname(config.databasePath), { recursive: true });
const store = new Store(config.databasePath);

/** Postet eine Nachricht in einen Kanal, aber nur einmal: die ID steht in der Datenbank. Panels werden dem Bot für spätere Aktualisierungen bekannt gemacht. */
async function fill(channelName: string, key: "welcome_message_id" | "rules_message_id" | `${PanelKind}_message_id`, build: () => Parameters<TextChannel["send"]>[0], panel?: PanelKind) {
  const channel = textChannels.get(channelName);
  const known = store.getSetting(key);
  // Panels aktualisiert der Bot selbst, Willkommen und Regeln kommen aus dem Code und werden bei jedem Lauf angeglichen.
  if (known && panel) return say("vorhanden", `Panel in #${channelName}`);
  if (known) {
    say("angleichen", `#${channelName}`);
    if (!dry && channel && await channel.messages.edit(known, build() as MessageEditOptions).then(() => true, () => false)) return;
    if (dry || !channel) return;
  } else say("füllen", `#${channelName}`);
  if (dry || !channel) return;
  const posted = await channel.send(build());
  store.setSetting(key, posted.id);
  if (panel) store.setSetting(`${panel}_channel_id`, channel.id);
}

if (!dry && store.settlements().length === 0) {
  say("setze", "Distrikte der Karte als Settlements");
  store.syncSettlements(DEFAULT_SETTLEMENTS);
}
await fill("willkommen", "welcome_message_id", welcomeMessage);
await fill("regeln", "rules_message_id", rulesMessage);
for (const kind of ["settlements", "bestand", "info"] as const) await fill(kind, `${kind}_message_id`, () => renderPanel(kind, store), kind);
store.close();

const leitung = roles.get("leitung");
const mitglied = roles.get("mitglied");
console.info("\nFür die .env.production:");
console.info(`ADMIN_ROLE_ID=${leitung?.id ?? "(wird beim echten Lauf angelegt)"}`);
console.info(`MEMBER_ROLE_ID=${mitglied?.id ?? "(wird beim echten Lauf angelegt)"}`);
await client.destroy();
