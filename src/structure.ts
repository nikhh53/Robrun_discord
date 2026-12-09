import type { PermissionsString } from "discord.js";

/** Rollen des Clans. Die Leitung ist die Rolle, die der Bot als Admin kennt (ADMIN_ROLE_ID). */
export type RoleKey = "leitung" | "mitglied" | "gast" | "updates";

export interface RoleSpec {
  key: RoleKey;
  name: string;
  permissions: PermissionsString[];
  mentionable: boolean;
}

export interface ChannelSpec {
  name: string;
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
  { key: "leitung", name: "Leitung", permissions: ["ManageMessages", "ModerateMembers", "ManageEvents", "CreateInstantInvite"], mentionable: false },
  { key: "mitglied", name: "Mitglied", permissions: [], mentionable: false },
  { key: "gast", name: "Gast", permissions: [], mentionable: false },
  { key: "updates", name: "Clan-Updates", permissions: [], mentionable: true }
];

export const CATEGORIES: CategorySpec[] = [
  {
    name: "START",
    viewers: ["gast", "mitglied", "leitung"],
    channels: [
      { name: "willkommen", kind: "text", botOnly: true, topic: "Begrüßung und Überblick über alle Kanäle" },
      { name: "regeln", kind: "text", botOnly: true, topic: "Die Clan-Regeln, bitte einmal lesen" },
      { name: "ankuendigungen", kind: "text", readOnly: true, topic: "Wichtiges von der Leitung, Ping nur an Clan-Updates" }
    ]
  },
  {
    name: "CLAN",
    viewers: ["mitglied", "leitung"],
    channels: [
      { name: "info", kind: "text", botOnly: true, topic: "Wer lagert was, Plan der nächsten 7 Tage, Hinweise der Leitung" },
      { name: "settlements", kind: "text", botOnly: true, topic: "Trag hier deinen Distrikt und deine Platznummer ein" },
      { name: "bestand", kind: "text", botOnly: true, topic: "Trag hier ein, was du lagerst, z. B. Decoder" },
      { name: "allgemein", kind: "text", alsoVisibleTo: ["gast"], topic: "Chat für alle, auch für Gäste" },
      { name: "run-planung", kind: "text", topic: "Absprachen zu Runs: wer kommt, wann, was mitbringen" },
      { name: "beute-und-ziele", kind: "text", topic: "Beute, Handel und Wochenziele" },
      { name: "tipps-und-routen", kind: "text", topic: "Routen, Ernte und Taktiken, ein Thema pro Beitrag" },
      { name: "screenshots-clips", kind: "text", topic: "Bilder und Clips aus dem Spiel" },
      { name: "offtopic", kind: "text", topic: "Alles, was nicht zum Spiel gehört" }
    ]
  },
  {
    name: "SPRACHE",
    viewers: ["mitglied", "leitung"],
    channels: [
      { name: "Lobby", kind: "voice", alsoVisibleTo: ["gast"] },
      { name: "Run-Gruppe 1", kind: "voice" },
      { name: "Run-Gruppe 2", kind: "voice" },
      { name: "AFK", kind: "voice" }
    ]
  },
  {
    name: "LEITUNG",
    viewers: ["leitung"],
    channels: [
      { name: "leitung", kind: "text", topic: "Interne Absprachen der Leitung" },
      { name: "mod-log", kind: "text", topic: "Protokolle und Vorfälle" }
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
