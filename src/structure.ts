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
      { name: "willkommen", kind: "text", readOnly: true },
      { name: "regeln", kind: "text", readOnly: true },
      { name: "ankuendigungen", kind: "text", readOnly: true }
    ]
  },
  {
    name: "CLAN",
    viewers: ["mitglied", "leitung"],
    channels: [
      { name: "info", kind: "text", readOnly: true },
      { name: "settlements", kind: "text", readOnly: true },
      { name: "bestand", kind: "text", readOnly: true },
      { name: "allgemein", kind: "text", alsoVisibleTo: ["gast"] },
      { name: "run-planung", kind: "text" },
      { name: "beute-und-ziele", kind: "text" },
      { name: "tipps-und-routen", kind: "text" },
      { name: "screenshots-clips", kind: "text" },
      { name: "offtopic", kind: "text" }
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
      { name: "leitung", kind: "text" },
      { name: "mod-log", kind: "text" }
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
  if (channel.readOnly) {
    entry("everyone").deny.push("SendMessages");
    entry("leitung").allow.push("SendMessages");
  }
  return result;
}
