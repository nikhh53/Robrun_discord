import { ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder, MessageFlags, SeparatorBuilder, TextDisplayBuilder } from "discord.js";
import { IDS } from "./panels.js";
import { CATEGORIES, categoryTitle } from "./structure.js";

// Schwarz-Weiß wie das Nemesis-Logo: nur Graustufen.
const COLORS = { purple: 0xffffff, green: 0xe0e0e0, amber: 0x9a9a9a, pink: 0x555555 };
const ASSETS = new URL("../assets/", import.meta.url);

export type ChannelIds = ReadonlyMap<string, string>;

type BannerFile = "welcome.png" | "rules.png" | "beitritt.png" | "mitglied.png" | "gast.png" | "willkommen-mitglied.png";

function banner(file: BannerFile) {
  return new AttachmentBuilder(new URL(file, ASSETS).pathname, { name: file });
}

function card(color: number, ...parts: string[]): ContainerBuilder {
  const container = new ContainerBuilder().setAccentColor(color);
  parts.forEach((part, index) => {
    if (index) container.addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(part));
  });
  return container;
}

function withBanner(file: BannerFile, color: number, intro: string): ContainerBuilder {
  return new ContainerBuilder().setAccentColor(color)
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: `attachment://${file}` } }))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(intro));
}

function payload(file: BannerFile, containers: ContainerBuilder[]) {
  return { components: containers, files: [banner(file)], flags: MessageFlags.IsComponentsV2 as const, allowedMentions: { parse: [] as [] } };
}

/** Klickbarer Kanal, solange die ID unbekannt ist (Probelauf) als Text. */
const channelLink = (ids: ChannelIds, name: string) => (ids.has(name) ? `<#${ids.get(name)}>` : `**#${name}**`);

export const welcomeMessage = (ids: ChannelIds = new Map()) => payload("welcome.png", [
  withBanner("welcome.png", COLORS.purple, "Schön, dass du da bist! Hier sprechen wir Runs, Lager und Pläne ab."),
  card(COLORS.green,
    "### 🚀 So geht es los",
    [
      "**1.** Du bist erstmal **Gast**. Die Leitung schaltet dich als **Mitglied** frei.",
      `**2.** Lies kurz die Regeln in ${channelLink(ids, "regeln")}.`,
      `**3.** Trag deinen Distrikt in ${channelLink(ids, "settlements")} ein und was du lagerst in ${channelLink(ids, "bestand")}.`,
      `**4.** Den Plan der nächsten Tage findest du in ${channelLink(ids, "info")}.`
    ].join("\n")),
  card(COLORS.amber,
    "### 🗺️ Wofür ist was da",
    ...CATEGORIES.filter((category) => category.name !== "LEITUNG").map((category) => {
      const lines = category.channels.filter((channel) => channel.topic).map((channel) => `${channel.emoji} ${channelLink(ids, channel.name)} · ${channel.topic}`);
      return `**${categoryTitle(category)}**\n${lines.length ? lines.join("\n") : "Lobby zum Treffen, Run-Gruppen für laufende Runs, AFK zum Parken"}`;
    })),
  card(COLORS.pink, "-# Inoffizieller Clan, nicht mit dem Entwickler von Rob Run verbunden.")
]);

export const rulesMessage = () => payload("rules.png", [
  withBanner("rules.png", COLORS.purple, "Damit es für alle Spaß macht, gilt Folgendes."),
  card(COLORS.green,
    "### 📜 Unsere Regeln",
    [
      "**1. Respekt:** keine Beleidigungen, keine Hetze.",
      "**2. Fair spielen:** kein Cheaten, keine Exploits, keine Weitergabe von Accounts.",
      "**3. Keine Werbung** und kein Spam.",
      "**4. Privatsphäre:** Private Daten anderer nicht ohne Ok teilen.",
      "**5. Absprachen gelten:** Wer für einen Run zusagt, kommt oder sagt rechtzeitig ab.",
      "**6. Die Leitung entscheidet** bei Streit."
    ].join("\n")),
  card(COLORS.amber, "-# Verstöße kann die Leitung mit Timeout oder Ausschluss ahnden.")
]);

const mention = (userId: string) => `<@${userId}>`;

export type JoinAnswer = { member: boolean; byUserId: string } | { left: true };

/** Frage an die Leitung bei einem Beitritt. Nach der Antwort entfallen die Knöpfe. */
export function joinCard(userId: string, answer?: JoinAnswer) {
  if (!answer) {
    const container = withBanner("beitritt.png", COLORS.purple,
      `${mention(userId)} ist dem Server beigetreten und hat vorerst die Rolle **Gast**.\nGehört die Person zum Clan?`);
    container.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(IDS.joinYes + userId).setLabel("Ja, Mitglied").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(IDS.joinNo + userId).setLabel("Nein, Gast").setStyle(ButtonStyle.Secondary)
    ));
    return payload("beitritt.png", [container]);
  }
  if ("left" in answer) {
    return payload("beitritt.png", [withBanner("beitritt.png", COLORS.amber, `${mention(userId)} hat den Server schon wieder verlassen.`)]);
  }
  return answer.member
    ? payload("mitglied.png", [withBanner("mitglied.png", COLORS.purple, `${mention(userId)} ist jetzt **Mitglied**.\n-# Bestätigt von ${mention(answer.byUserId)}`)])
    : payload("gast.png", [withBanner("gast.png", COLORS.amber, `${mention(userId)} bleibt **Gast**.\n-# Entschieden von ${mention(answer.byUserId)}`)]);
}

/** Begrüßung in #willkommen, sobald die Leitung "Ja" gedrückt hat. */
export const memberWelcome = (userId: string, ids: ChannelIds = new Map()) => payload("willkommen-mitglied.png", [
  withBanner("willkommen-mitglied.png", COLORS.purple, `## Willkommen im Clan, ${mention(userId)}!\nSchön, dass du da bist. Du gehörst jetzt offiziell zu Nemesis.`),
  card(COLORS.green,
    "### 🚀 Dein Start",
    [
      `🏘️ Trag in ${channelLink(ids, "settlements")} deinen Distrikt und deine Platznummer ein`,
      `📦 Sag in ${channelLink(ids, "bestand")}, was du lagerst`,
      `🗓️ Schau in ${channelLink(ids, "info")} nach dem Plan der nächsten Tage`,
      "🎙️ Spring in die Lobby, wenn du Lust auf einen Run hast"
    ].join("\n")),
  card(COLORS.pink, "-# Fragen? Die Leitung hilft dir gern weiter. Inoffizieller Clan, nicht mit dem Entwickler von Rob Run verbunden.")
]);
