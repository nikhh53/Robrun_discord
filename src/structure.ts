import type { PermissionsString } from "discord.js";

/** Rollen des Clans. Die Leitung ist die Rolle, die der Bot als Admin kennt (ADMIN_ROLE_ID). */
export type RoleKey = "leitung" | "mitglied" | "gast" | "updates";

export interface RoleSpec {
  key: RoleKey;
  name: string;
  permissions: PermissionsString[];
  mentionable: boolean;
  color: number;
  /** In der Mitgliederliste getrennt anzeigen. */
  hoist: boolean;
}

export interface ChannelSpec {
  name: string;
  emoji: string;
  kind: "text" | "voice";
  /** Nur die Leitung schreibt. */
  readOnly?: boolean;
  /** Nur der Bot schreibt, auch die Leitung nicht: Kanäle mit Panels. */
  botOnly?: boolean;
  /** Kanalthema in einer Zeile, sagt wofür der Kanal da ist. */
  topic?: string;
  /** Weitere Rollen, die diesen Kanal sehen, obwohl die Kategorie sie ausschließt. */
  alsoVisibleTo?: RoleKey[];
}

export interface CategorySpec {
  name: string;
  emoji: string;
  /** Wer die Kategorie sieht. Für alle anderen ist sie unsichtbar. */
  viewers: RoleKey[];
  channels: ChannelSpec[];
}

export interface Overwrite {
  /** Rollenschlüssel, "everyone" oder "bot". */
  who: RoleKey | "everyone" | "bot";
  allow: PermissionsString[];
  deny: PermissionsString[];
}

export const ROLES: RoleSpec[] = [
  { key: "leitung", name: "Leitung", permissions: ["ManageMessages", "ModerateMembers", "ManageEvents", "CreateInstantInvite"], mentionable: false, color: 0xffffff, hoist: true },
  { key: "mitglied", name: "Mitglied", permissions: [], mentionable: false, color: 0xcfcfcf, hoist: true },
  { key: "gast", name: "Gast", permissions: [], mentionable: false, color: 0x7a7a7a, hoist: false },
  { key: "updates", name: "Clan-Updates", permissions: [], mentionable: true, color: 0xa8a8a8, hoist: false }
];

export const CATEGORIES: CategorySpec[] = [
  {
    name: "START",
    emoji: "🏁",
    viewers: ["gast", "mitglied", "leitung"],
    channels: [
      { name: "willkommen", emoji: "👋", kind: "text", botOnly: true, topic: "Begrüßung und Überblick über alle Kanäle" },
      { name: "regeln", emoji: "📜", kind: "text", botOnly: true, topic: "Die Clan-Regeln, bitte einmal lesen" },
      { name: "ankuendigungen", emoji: "📣", kind: "text", readOnly: true, topic: "Wichtiges von der Leitung, Ping nur an Clan-Updates" }
    ]
  },
  {
    name: "CLAN",
    emoji: "🏰",
    viewers: ["mitglied", "leitung"],
    channels: [
      { name: "info", emoji: "🧭", kind: "text", botOnly: true, topic: "Wer lagert was, Plan der nächsten 7 Tage, Hinweise der Leitung" },
      { name: "settlements", emoji: "🏘️", kind: "text", botOnly: true, topic: "Trag hier deinen Distrikt und deine Platznummer ein" },
      { name: "bestand", emoji: "📦", kind: "text", botOnly: true, topic: "Trag hier ein, was du lagerst, z. B. Decoder" },
      { name: "allgemein", emoji: "💬", kind: "text", alsoVisibleTo: ["gast"], topic: "Chat für alle, auch für Gäste" },
      { name: "run-planung", emoji: "🗓️", kind: "text", topic: "Absprachen zu Runs: wer kommt, wann, was mitbringen" },
      { name: "beute-und-ziele", emoji: "🎯", kind: "text", topic: "Beute, Handel und Wochenziele" },
      { name: "tipps-und-routen", emoji: "🧠", kind: "text", topic: "Routen, Ernte und Taktiken, ein Thema pro Beitrag" },
      { name: "screenshots-clips", emoji: "📸", kind: "text", topic: "Bilder und Clips aus dem Spiel" },
      { name: "offtopic", emoji: "🎲", kind: "text", topic: "Alles, was nicht zum Spiel gehört" }
    ]
  },
  {
    name: "SPRACHE",
    emoji: "🔊",
    viewers: ["mitglied", "leitung"],
    channels: [
      { name: "Lobby", emoji: "🎧", kind: "voice", alsoVisibleTo: ["gast"] },
      { name: "Run-Gruppe 1", emoji: "🏃", kind: "voice" },
      { name: "Run-Gruppe 2", emoji: "🏃", kind: "voice" },
      { name: "AFK", emoji: "💤", kind: "voice" }
    ]
  },
  {
    name: "LEITUNG",
    emoji: "🛡️",
    viewers: ["leitung"],
    channels: [
      { name: "leitung", emoji: "🛡️", kind: "text", topic: "Interne Absprachen der Leitung" },
      { name: "mod-log", emoji: "📋", kind: "text", topic: "Protokolle und Vorfälle" }
    ]
  }
];

export function categoryOverwrites(category: CategorySpec): Overwrite[] {
  return [
    { who: "everyone", allow: [], deny: ["ViewChannel"] },
    ...category.viewers.map((who): Overwrite => ({ who, allow: ["ViewChannel"], deny: [] })),
    { who: "bot", allow: ["ViewChannel", "SendMessages"], deny: [] }
  ];
}

/** Ein Kanal bekommt die Rechte seiner Kategorie plus seine eigenen, denn mit eigenen Rechten löst er sich von der Kategorie. */
export function channelOverwrites(category: CategorySpec, channel: ChannelSpec): Overwrite[] {
  const result = categoryOverwrites(category);
  // Pro Rolle genau ein Eintrag, sonst lehnt Discord die Liste ab.
  const entry = (who: Overwrite["who"]): Overwrite => {
    const existing = result.find((overwrite) => overwrite.who === who);
    if (existing) return existing;
    const created: Overwrite = { who, allow: [], deny: [] };
    result.push(created);
    return created;
  };
  for (const who of channel.alsoVisibleTo ?? []) entry(who).allow.push("ViewChannel");
  if (channel.botOnly) entry("everyone").deny.push("SendMessages", "CreatePublicThreads", "CreatePrivateThreads", "SendMessagesInThreads");
  else if (channel.readOnly) {
    entry("everyone").deny.push("SendMessages");
    entry("leitung").allow.push("SendMessages");
  }
  return result;
}

const SEPARATOR = "｜";

/** Name, wie ihn Discord anzeigt: Emoji, Trennstrich, Name. Textkanäle schreibt Discord klein und mit Bindestrichen. */
export function channelTitle(channel: ChannelSpec): string {
  const title = `${channel.emoji}${SEPARATOR}${channel.name}`;
  return channel.kind === "text" ? title.toLowerCase().replace(/ /g, "-") : title;
}

export function categoryTitle(category: CategorySpec): string {
  return `${category.emoji} ${category.name}`;
}

/** Namen, unter denen es den Kanal vor der Emoji-Umbenennung gab. */
export function legacyNames(channel: ChannelSpec): string[] {
  return [channel.name.toLowerCase().replace(/ /g, "-"), channel.name.toLowerCase()];
}
