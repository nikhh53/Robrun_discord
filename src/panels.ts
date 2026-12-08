import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, LabelBuilder, MessageFlags, ModalBuilder,
  StringSelectMenuBuilder, TextDisplayBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder
} from "discord.js";
import type { Holding, Item, Residence, Settlement } from "./store.js";

export const IDS = {
  settle: "cl:settle",
  settleEdit: "cl:settle:edit",
  settleModal: "cl:settle:modal",
  item: "cl:item",
  itemEdit: "cl:item:edit",
  itemModal: "cl:item:modal",
  listText: "cl:list:text",
  // Mit angehängter Item-ID, z. B. "cl:amount:3".
  amountModal: "cl:amount:",
  amountText: "cl:amount:text",
  amountUser: "cl:amount:user"
} as const;

export const NO_SETTLEMENT = "none";

// Discord erlaubt in einer Components-v2-Nachricht insgesamt 4000 Zeichen Text.
const TEXT_BUDGET = 3600;
const ACCENT = 0x2f9e6b;
const LIST_MAX_LENGTH = 1500;
const MODAL_TITLE_NAME = 30;

type Message = { components: ContainerBuilder[]; flags: typeof MessageFlags.IsComponentsV2; allowedMentions: { parse: [] } };

function message(container: ContainerBuilder): Message {
  return { components: [container], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

function truncate(text: string, budget: number): string {
  if (text.length <= budget) return text;
  const hint = "\n-# … weitere Einträge passen nicht in die Nachricht";
  const cut = text.lastIndexOf("\n", budget - hint.length);
  return text.slice(0, cut > 0 ? cut : budget - hint.length) + hint;
}

const mention = (userId: string) => `<@${userId}>`;

export function settlementPanel(settlements: Settlement[], residences: Residence[]): Message {
  const lines = ["## Settlements", "Wähle unten dein Settlement. Du kannst jederzeit wechseln oder dich austragen."];
  const container = new ContainerBuilder().setAccentColor(ACCENT);
  if (!settlements.length) lines.push("", "-# Noch keine Settlements angelegt. Die Leitung kann sie unten verwalten.");
  for (const settlement of settlements) {
    const people = residences.filter((residence) => residence.settlementId === settlement.id).map((residence) => mention(residence.userId));
    lines.push("", `**${settlement.name}** · ${people.length}`, people.length ? people.join(" ") : "-# niemand");
  }
  if (settlements.length) lines.push("", `-# ${residences.length} eingetragen`);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(truncate(lines.join("\n"), TEXT_BUDGET)));
  if (settlements.length) {
    container.addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder().setCustomId(IDS.settle).setPlaceholder("In welchem Settlement bist du?").addOptions(
        ...settlements.map((settlement) => ({ label: settlement.name, value: String(settlement.id) })),
        { label: "Keins / austragen", value: NO_SETTLEMENT }
      )
    ));
  }
  container.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(IDS.settleEdit).setLabel("Settlements verwalten").setStyle(ButtonStyle.Secondary)
  ));
  return message(container);
}

export function bestandPanel(items: Item[], holdings: Holding[]): Message {
  const lines = ["## Bestand", "Der Hauptteil liegt bei einer Person, Rest kann bei anderen lagern. Wähle unten ein Item und trage ein, wie viel bei wem liegt. Alles von Hand."];
  const container = new ContainerBuilder().setAccentColor(ACCENT);
  if (!items.length) lines.push("", "-# Noch keine Items angelegt. Die Leitung kann sie unten verwalten.");
  for (const item of items) {
    const [main, ...others] = holdings.filter((holding) => holding.itemId === item.id).sort((a, b) => b.amount - a.amount);
    const owners = main ? [main, ...others] : [];
    const total = owners.reduce((sum, holding) => sum + holding.amount, 0);
    const state = item.target === null ? `${total}` : `${total} von ${item.target}${total >= item.target ? " ✅" : ""}`;
    lines.push("", `**${item.name}** · ${state}`, main ? `📦 ${mention(main.userId)} **${main.amount}**` : "-# noch niemand");
    if (others.length) lines.push(`-# außerdem bei ${others.map((holding) => `${mention(holding.userId)} ${holding.amount}`).join(" · ")}`);
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(truncate(lines.join("\n"), TEXT_BUDGET)));
  if (items.length) {
    container.addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder().setCustomId(IDS.item).setPlaceholder("Item wählen und Menge eintragen").addOptions(
        items.map((item) => ({ label: item.name, value: String(item.id), ...(item.target === null ? {} : { description: `Soll: ${item.target}` }) }))
      )
    ));
  }
  container.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(IDS.itemEdit).setLabel("Items verwalten").setStyle(ButtonStyle.Secondary)
  ));
  return message(container);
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
  return listModal(IDS.settleModal, "Settlements verwalten", "Settlements", "Eins pro Zeile. Gestrichene verlieren ihre Mitglieder.", settlements.map((settlement) => settlement.name).join("\n"));
}

export function itemsModal(items: Item[]): ModalBuilder {
  return listModal(IDS.itemModal, "Items verwalten", "Items", "Eins pro Zeile, optional mit Soll: Decoder | 10. Gestrichene verlieren ihre Mengen.", items.map((item) => (item.target === null ? item.name : `${item.name} | ${item.target}`)).join("\n"));
}
