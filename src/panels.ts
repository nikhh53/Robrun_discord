import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, LabelBuilder, MessageFlags, ModalBuilder,
  SeparatorBuilder, StringSelectMenuBuilder, TextDisplayBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder
} from "discord.js";
import { addDays, formatDay } from "./dates.js";
import { DEFAULT_SETTLEMENTS, NOTES_MAX_LENGTH, TIERS } from "./lists.js";
import type { Holding, Item, PlanEntry, Residence, Settlement } from "./store.js";

export const IDS = {
  settle: "cl:settle",
  settleEdit: "cl:settle:edit",
  settleModal: "cl:settle:modal",
  // Mit angehängter Settlement-ID, z. B. "cl:plot:4".
  plotModal: "cl:plot:",
  plotText: "cl:plot:text",
  item: "cl:item",
  itemEdit: "cl:item:edit",
  itemModal: "cl:item:modal",
  planEdit: "cl:plan:edit",
  planModal: "cl:plan:modal",
  notesEdit: "cl:notes:edit",
  notesModal: "cl:notes:modal",
  notesText: "cl:notes:text",
  listText: "cl:list:text",
  // Mit angehängter Item-ID, z. B. "cl:amount:3".
  amountModal: "cl:amount:",
  amountText: "cl:amount:text",
  amountUser: "cl:amount:user",
  // Mit angehängter Person, z. B. "cl:join:yes:123…".
  joinYes: "cl:join:yes:",
  joinNo: "cl:join:no:"
} as const;

export const NO_SETTLEMENT = "none";

// Discord erlaubt in einer Components-v2-Nachricht insgesamt 4000 Zeichen Text.
const TEXT_BUDGET = 3600;
const TIER_BUDGET = 1100;
// Schwarz-Weiß wie das Nemesis-Logo: Stufen unterscheiden sich nur im Grauton.
const ACCENT = 0xe0e0e0;
const TIER_COLORS: Record<number, number> = { 1: 0x7a7a7a, 2: 0xb8b8b8, 3: 0xffffff };
const BAR_LENGTH = 10;
const LIST_MAX_LENGTH = 1500;
const MODAL_TITLE_NAME = 30;

type Message = { components: ContainerBuilder[]; flags: typeof MessageFlags.IsComponentsV2; allowedMentions: { parse: [] } };

function message(...containers: ContainerBuilder[]): Message {
  return { components: containers, flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

function truncate(text: string, budget: number): string {
  if (text.length <= budget) return text;
  const hint = "\n-# … weitere Einträge passen nicht in die Nachricht";
  const cut = text.lastIndexOf("\n", budget - hint.length);
  return text.slice(0, cut > 0 ? cut : budget - hint.length) + hint;
}

const mention = (userId: string) => `<@${userId}>`;

const text = (content: string) => new TextDisplayBuilder().setContent(content);

function occupants(residences: Residence[]): string {
  const sorted = [...residences].sort((a, b) => (a.plot ?? Infinity) - (b.plot ?? Infinity));
  return sorted.map((residence) => (residence.plot === null ? mention(residence.userId) : `**#${residence.plot}** ${mention(residence.userId)}`)).join(" · ");
}

export function settlementPanel(settlements: Settlement[], residences: Residence[]): Message {
  const head = new ContainerBuilder().setAccentColor(ACCENT).addTextDisplayComponents(text(
    "## 🏘️ Settlements\nWähle unten deinen Distrikt und trage deine Platznummer ein, z. B. **Highlands #23**. Wechseln und austragen geht jederzeit."
    + (settlements.length ? "" : "\n\n-# Noch keine Settlements angelegt. Die Leitung kann sie unten verwalten.")
  ));
  const containers = [head];
  for (const tier of TIERS) {
    const inTier = settlements.filter((settlement) => settlement.tier === tier);
    if (!inTier.length) continue;
    const full = inTier.filter((settlement) => residences.some((residence) => residence.settlementId === settlement.id));
    const empty = inTier.filter((settlement) => !full.includes(settlement));
    const lines = [`### Stufe ${tier}`];
    for (const settlement of full) {
      const people = residences.filter((residence) => residence.settlementId === settlement.id);
      lines.push(`**${settlement.name}** · ${people.length}`, occupants(people));
    }
    if (empty.length) lines.push(`-# leer: ${empty.map((settlement) => settlement.name).join(" · ")}`);
    containers.push(new ContainerBuilder().setAccentColor(TIER_COLORS[tier] ?? ACCENT).addTextDisplayComponents(text(truncate(lines.join("\n"), TIER_BUDGET))));
  }
  const controls = new ContainerBuilder().setAccentColor(ACCENT);
  if (settlements.length) {
    controls.addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder().setCustomId(IDS.settle).setPlaceholder("In welchem Distrikt wohnst du?").addOptions(
        ...settlements.map((settlement) => ({ label: settlement.name, value: String(settlement.id), description: `Stufe ${settlement.tier}` })),
        { label: "Keins / austragen", value: NO_SETTLEMENT }
      )
    ));
  }
  controls.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(IDS.settleEdit).setLabel("Settlements verwalten").setStyle(ButtonStyle.Secondary)
  ));
  containers.push(controls);
  return message(...containers);
}

function bar(total: number, target: number): string {
  const filled = Math.min(BAR_LENGTH, Math.round((total / target) * BAR_LENGTH));
  return `${"🟩".repeat(filled)}${"⬛".repeat(BAR_LENGTH - filled)} ${Math.min(100, Math.round((total / target) * 100))} %`;
}

export function bestandPanel(items: Item[], holdings: Holding[]): Message {
  const head = new ContainerBuilder().setAccentColor(ACCENT).addTextDisplayComponents(text(
    "## 📦 Bestand\nDer Hauptteil liegt bei einer Person, Rest kann bei anderen lagern. Wähle unten ein Item und trage ein, wie viel bei wem liegt. Alles von Hand."
    + (items.length ? "" : "\n\n-# Noch keine Items angelegt. Die Leitung kann sie unten verwalten.")
  ));
  const list = new ContainerBuilder().setAccentColor(ACCENT);
  const budget = Math.floor(TEXT_BUDGET / Math.max(items.length, 1));
  items.forEach((item, index) => {
    const [main, ...others] = holdings.filter((holding) => holding.itemId === item.id).sort((a, b) => b.amount - a.amount);
    const total = [main, ...others].reduce((sum, holding) => sum + (holding?.amount ?? 0), 0);
    const lines = [`**${item.name}** · ${item.target === null ? total : `${total} von ${item.target}${total >= item.target ? " ✅" : ""}`}`];
    if (item.target !== null) lines.push(bar(total, item.target));
    lines.push(main ? `📦 ${mention(main.userId)} **${main.amount}**` : "-# noch niemand");
    if (others.length) lines.push(`-# außerdem bei ${others.map((holding) => `${mention(holding.userId)} ${holding.amount}`).join(" · ")}`);
    if (index) list.addSeparatorComponents(new SeparatorBuilder());
    list.addTextDisplayComponents(text(truncate(lines.join("\n"), budget)));
  });
  const controls = new ContainerBuilder().setAccentColor(ACCENT);
  if (items.length) {
    controls.addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder().setCustomId(IDS.item).setPlaceholder("Item wählen und Menge eintragen").addOptions(
        items.map((item) => ({ label: item.name, value: String(item.id), ...(item.target === null ? {} : { description: `Soll: ${item.target}` }) }))
      )
    ));
  }
  controls.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(IDS.itemEdit).setLabel("Items verwalten").setStyle(ButtonStyle.Secondary)
  ));
  return message(...(items.length ? [head, list, controls] : [head, controls]));
}

/** Formular für die Platznummer im gewählten Settlement. */
export function plotModal(settlement: Settlement, current: number | null): ModalBuilder {
  const input = new TextInputBuilder().setCustomId(IDS.plotText).setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(4).setPlaceholder("z. B. 23");
  if (current !== null) input.setValue(String(current));
  return new ModalBuilder()
    .setCustomId(`${IDS.plotModal}${settlement.id}`)
    .setTitle(`${settlement.name.slice(0, MODAL_TITLE_NAME)} (Stufe ${settlement.tier})`)
    .addLabelComponents(new LabelBuilder().setLabel("Deine Platznummer").setDescription("Leer lassen, wenn du sie nicht weißt.").setTextInputComponent(input));
}

/** Formular für die Menge eines Items: wer sie lagert und wie viel. */
export function amountModal(item: Item, userId: string, current: number): ModalBuilder {
  return new ModalBuilder()
    .setCustomId(`${IDS.amountModal}${item.id}`)
    .setTitle(`Bestand: ${item.name.slice(0, MODAL_TITLE_NAME)}`)
    .addLabelComponents(
      new LabelBuilder().setLabel("Wer lagert es?").setDescription("Du selbst. Für andere trägt die Leitung ein.").setUserSelectMenuComponent(
        new UserSelectMenuBuilder().setCustomId(IDS.amountUser).setDefaultUsers(userId).setMinValues(1).setMaxValues(1)
      ),
      new LabelBuilder().setLabel("Wie viele?").setDescription("Setzt die Menge dieser Person neu. 0 trägt sie aus.").setTextInputComponent(
        new TextInputBuilder().setCustomId(IDS.amountText).setStyle(TextInputStyle.Short).setMaxLength(5).setValue(String(current))
      )
    );
}

function listModal(customId: string, title: string, label: string, description: string, current: string): ModalBuilder {
  return new ModalBuilder().setCustomId(customId).setTitle(title).addLabelComponents(
    new LabelBuilder().setLabel(label).setDescription(description).setTextInputComponent(
      new TextInputBuilder().setCustomId(IDS.listText).setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(LIST_MAX_LENGTH).setValue(current)
    )
  );
}

export function settlementsModal(settlements: Settlement[]): ModalBuilder {
  const current = (settlements.length ? settlements : DEFAULT_SETTLEMENTS).map((settlement) => `${settlement.name} | ${settlement.tier}`).join("\n");
  return listModal(IDS.settleModal, "Settlements verwalten", "Settlements mit Stufe", "Eins pro Zeile: Name | Stufe (1-3). Gestrichene verlieren ihre Mitglieder.", current);
}

export function itemsModal(items: Item[]): ModalBuilder {
  return listModal(IDS.itemModal, "Items verwalten", "Items", "Eins pro Zeile, optional mit Soll: Decoder | 10. Gestrichene verlieren ihre Mengen.", items.map((item) => (item.target === null ? item.name : `${item.name} | ${item.target}`)).join("\n"));
}

const PLAN_DAYS = 7;
const INFO_BUDGET = 1400;

/** Wer was lagert: pro Person eine Zeile, größte Lager zuerst. */
function storageLines(items: Item[], holdings: Holding[]): string[] {
  const byUser = new Map<string, Holding[]>();
  for (const holding of holdings) byUser.set(holding.userId, [...(byUser.get(holding.userId) ?? []), holding]);
  const order = new Map(items.map((item, index) => [item.id, index]));
  const names = new Map(items.map((item) => [item.id, item.name]));
  return [...byUser.entries()]
    .map(([userId, owned]) => ({ userId, owned: owned.sort((a, b) => (order.get(a.itemId) ?? 0) - (order.get(b.itemId) ?? 0)), total: owned.reduce((sum, holding) => sum + holding.amount, 0) }))
    .sort((a, b) => b.total - a.total)
    .map(({ userId, owned }) => `${mention(userId)} · ${owned.map((holding) => `${names.get(holding.itemId)} **${holding.amount}**`).join(" · ")}`);
}

function planLines(plan: PlanEntry[], today: string): string[] {
  const lines: string[] = [];
  for (let offset = 0; offset < PLAN_DAYS; offset++) {
    const day = addDays(today, offset);
    const entries = plan.filter((entry) => entry.day === day);
    if (!entries.length) continue;
    const label = offset === 0 ? " · heute" : offset === 1 ? " · morgen" : "";
    lines.push(`**${formatDay(day)}**${label}`, ...entries.map((entry) => `- ${entry.time ? `**${entry.time}** ` : ""}${entry.text}`));
  }
  return lines;
}

export function infoPanel(items: Item[], holdings: Holding[], plan: PlanEntry[], notes: string, today: string): Message {
  const head = new ContainerBuilder().setAccentColor(ACCENT).addTextDisplayComponents(text("## 🧭 Info\nWer was lagert, was in den nächsten Tagen ansteht und was die Leitung sagen will."));
  const storage = storageLines(items, holdings);
  const planned = planLines(plan, today);
  const containers = [
    head,
    new ContainerBuilder().setAccentColor(TIER_COLORS[1] ?? ACCENT).addTextDisplayComponents(text(truncate(["### 📦 Wer lagert was", ...(storage.length ? storage : ["-# Noch nichts eingetragen."])].join("\n"), INFO_BUDGET))),
    new ContainerBuilder().setAccentColor(TIER_COLORS[2] ?? ACCENT).addTextDisplayComponents(text(truncate([`### 🗓️ Plan, nächste ${PLAN_DAYS} Tage`, ...(planned.length ? planned : ["-# Nichts geplant."])].join("\n"), INFO_BUDGET)))
  ];
  if (notes) containers.push(new ContainerBuilder().setAccentColor(TIER_COLORS[3] ?? ACCENT).addTextDisplayComponents(text(truncate(`### 📌 Hinweise\n${notes}`, INFO_BUDGET))));
  containers.push(new ContainerBuilder().setAccentColor(ACCENT).addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(IDS.planEdit).setLabel("Plan verwalten").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(IDS.notesEdit).setLabel("Hinweise bearbeiten").setStyle(ButtonStyle.Secondary)
  )));
  return message(...containers);
}

export function planModal(plan: PlanEntry[]): ModalBuilder {
  return listModal(IDS.planModal, "Plan verwalten", "Plan", "Eins pro Zeile: 10.12. 20:00 | Raid (Uhrzeit optional). Alte Tage entfallen.", plan.map((entry) => `${entry.day.slice(8, 10)}.${entry.day.slice(5, 7)}.${entry.time ? ` ${entry.time}` : ""} | ${entry.text}`).join("\n"));
}

export function notesModal(notes: string): ModalBuilder {
  return new ModalBuilder().setCustomId(IDS.notesModal).setTitle("Hinweise bearbeiten").addLabelComponents(
    new LabelBuilder().setLabel("Hinweise").setDescription("Frei, z. B. das Ziel der Woche. Leer löscht die Karte.").setTextInputComponent(
      new TextInputBuilder().setCustomId(IDS.notesText).setStyle(TextInputStyle.Paragraph).setRequired(false).setMaxLength(NOTES_MAX_LENGTH).setValue(notes)
    )
  );
}

export type JoinAnswer = { member: boolean; byUserId: string } | { left: true };

/** Frage an die Leitung bei einem Beitritt. Nach der Antwort entfallen die Knöpfe. */
export function joinCard(userId: string, answer?: JoinAnswer): Message {
  const container = new ContainerBuilder().setAccentColor(ACCENT);
  if (!answer) {
    container.addTextDisplayComponents(text(`## 👋 Neu auf dem Server\n${mention(userId)} ist beigetreten. Ist die Person Mitglied im Clan?`));
    container.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(IDS.joinYes + userId).setLabel("Ja, Mitglied").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(IDS.joinNo + userId).setLabel("Nein, Gast").setStyle(ButtonStyle.Secondary)
    ));
  } else if ("left" in answer) {
    container.addTextDisplayComponents(text(`## 👋 Neu auf dem Server\n${mention(userId)} hat den Server schon wieder verlassen.`));
  } else {
    container.addTextDisplayComponents(text(answer.member
      ? `## ✅ Mitglied\n${mention(userId)} ist jetzt Mitglied. Bestätigt von ${mention(answer.byUserId)}.`
      : `## 👤 Gast\n${mention(userId)} bleibt Gast. Entschieden von ${mention(answer.byUserId)}.`));
  }
  return message(container);
}

/** Begrüßung in #willkommen, sobald die Leitung "Ja" gedrückt hat. */
export function welcomeMessage(userId: string): Message {
  return message(new ContainerBuilder().setAccentColor(ACCENT).addTextDisplayComponents(text(
    `## 🎉 Willkommen im Clan, ${mention(userId)}!\n`
    + "Schön, dass du da bist. Schau kurz in die Regeln, dann kannst du direkt loslegen:\n"
    + "🏘️ Trag dein **Settlement** ein\n📦 Sag uns, was du im **Bestand** hast\n💬 Und quatsch einfach mit, wir beißen nicht."
  )));
}
