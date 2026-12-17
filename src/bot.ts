import {
  ChannelType, Client, Events, GatewayIntentBits, MessageFlags, PermissionFlagsBits, RESTJSONErrorCodes, SlashCommandBuilder,
  type ButtonInteraction, type Guild, type GuildMember, type ChatInputCommandInteraction, type Interaction, type ModalSubmitInteraction, type StringSelectMenuInteraction
} from "discord.js";
import type { Config } from "./config.js";
import { berlinToday } from "./dates.js";
import { parseAmount, parseItems, parsePlan, parsePlot, parseSettlements } from "./lists.js";
import { amountModal, IDS, itemsModal, NO_SETTLEMENT, notesModal, planModal, plotModal, settlementsModal } from "./panels.js";
import { renderPanel } from "./render.js";
import { joinCard, memberWelcome } from "./texts.js";
import type { PanelKind, Store } from "./store.js";

const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const DAY_CHECK_INTERVAL_MS = 5 * 60 * 1000;

const commands = [
  new SlashCommandBuilder()
    .setName("clan")
    .setDescription("Clan-Panels verwalten")
    .addSubcommand((sub) => sub.setName("settlements").setDescription("Das Settlement-Panel in diesem Kanal anlegen"))
    .addSubcommand((sub) => sub.setName("bestand").setDescription("Das Bestands-Panel in diesem Kanal anlegen"))
    .addSubcommand((sub) => sub.setName("info").setDescription("Das Info-Panel (Lager, Plan, Hinweise) in diesem Kanal anlegen"))
];

/** Rechte, die eine Rolle zur Team-Rolle machen. Solche Rollen vergibt der Bot nie. */
const STAFF_PERMISSIONS = [
  PermissionFlagsBits.Administrator, PermissionFlagsBits.ManageGuild, PermissionFlagsBits.ManageRoles, PermissionFlagsBits.ManageChannels,
  PermissionFlagsBits.ManageMessages, PermissionFlagsBits.KickMembers, PermissionFlagsBits.BanMembers, PermissionFlagsBits.ModerateMembers
];

const ephemeral = (content: string) => ({ content, flags: MessageFlags.Ephemeral as const });

function hasRole(interaction: Interaction, roleId: string): boolean {
  const roles = interaction.member?.roles;
  return Array.isArray(roles) ? roles.includes(roleId) : roles?.cache.has(roleId) ?? false;
}

export class ClanBot {
  private readonly client = new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers] });

  constructor(private readonly config: Config, private readonly store: Store) {
    this.client.once(Events.ClientReady, (client) => {
      console.info(`Angemeldet als ${client.user.tag}`);
      void client.application.commands.set(commands, config.guildId).catch((error: unknown) => console.error("Befehle konnten nicht registriert werden", error));
      const cleanup = () => void this.forgetLeavers().catch((error: unknown) => console.error("Aufräumen fehlgeschlagen", error));
      cleanup();
      setInterval(cleanup, CLEANUP_INTERVAL_MS);
      // Nach Mitternacht soll der Plan sofort den neuen Tag zeigen.
      let shownDay = berlinToday();
      setInterval(() => {
        const today = berlinToday();
        if (today === shownDay) return;
        shownDay = today;
        void this.refreshPanel("info").catch((error: unknown) => console.error("Info-Panel konnte nicht aktualisiert werden", error));
      }, DAY_CHECK_INTERVAL_MS);
    });
    this.client.on(Events.GuildMemberAdd, (member) => void this.askAboutNewMember(member).catch((error: unknown) => console.error("Beitritt konnte nicht gemeldet werden", error)));
    this.client.on(Events.InteractionCreate, (interaction) => void this.handle(interaction).catch(async (error: unknown) => {
      console.error("Interaktion fehlgeschlagen", error);
      if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
        await interaction.reply(ephemeral("Das hat nicht geklappt. Versuch es bitte gleich noch einmal.")).catch(() => undefined);
      }
    }));
  }

  async start(): Promise<void> {
    await this.client.login(this.config.token);
  }

  async stop(): Promise<void> {
    await this.client.destroy();
  }

  private isAdmin(interaction: Interaction): boolean {
    return hasRole(interaction, this.config.adminRoleId);
  }

  private async handle(interaction: Interaction): Promise<void> {
    if (!interaction.isRepliable()) return;
    if (interaction.guildId !== this.config.guildId) {
      await interaction.reply(ephemeral("Dieser Bot ist nur für den Clan-Server."));
      return;
    }
    if (interaction.isButton() && (interaction.customId.startsWith(IDS.joinYes) || interaction.customId.startsWith(IDS.joinNo))) {
      return this.answerJoin(interaction);
    }
    if (!this.isAdmin(interaction) && !hasRole(interaction, this.config.memberRoleId)) {
      await interaction.reply(ephemeral("Das ist nur für Clan-Mitglieder."));
      return;
    }
    if (interaction.isChatInputCommand()) return this.command(interaction);
    if (interaction.isStringSelectMenu() && interaction.customId === IDS.settle) return this.chooseSettlement(interaction);
    if (interaction.isStringSelectMenu() && interaction.customId === IDS.item) return this.openAmount(interaction);
    if (interaction.isModalSubmit() && interaction.customId.startsWith(IDS.amountModal)) return this.saveAmount(interaction);
    if (interaction.isModalSubmit() && interaction.customId.startsWith(IDS.plotModal)) return this.saveResidence(interaction);
    // Alles Weitere ist Verwalten und nur für die Leitung.
    const manage = interaction.isButton() || interaction.isModalSubmit();
    if (!manage) return;
    if (!this.isAdmin(interaction)) {
      await interaction.reply(ephemeral("Das darf nur die Leitung."));
      return;
    }
    if (interaction.isButton() && interaction.customId === IDS.settleEdit) return this.openSettlements(interaction);
    if (interaction.isButton() && interaction.customId === IDS.itemEdit) return this.openItems(interaction);
    if (interaction.isButton() && interaction.customId === IDS.planEdit) return interaction.showModal(planModal(this.store.planFrom(berlinToday())));
    if (interaction.isButton() && interaction.customId === IDS.notesEdit) return interaction.showModal(notesModal(this.store.getSetting("info_notes") ?? ""));
    if (interaction.isModalSubmit() && interaction.customId === IDS.planModal) return this.savePlan(interaction);
    if (interaction.isModalSubmit() && interaction.customId === IDS.notesModal) return this.saveNotes(interaction);
    if (interaction.isModalSubmit() && interaction.customId === IDS.settleModal) return this.saveSettlements(interaction);
    if (interaction.isModalSubmit() && interaction.customId === IDS.itemModal) return this.saveItems(interaction);
  }

  private async command(interaction: ChatInputCommandInteraction): Promise<void> {
    if (interaction.commandName !== "clan") return;
    if (!this.isAdmin(interaction)) {
      await interaction.reply(ephemeral("Das darf nur die Leitung."));
      return;
    }
    const channel = interaction.channel;
    if (channel?.type !== ChannelType.GuildText) {
      await interaction.reply(ephemeral("Das Panel geht nur in einem normalen Textkanal."));
      return;
    }
    const kind = interaction.options.getSubcommand() as PanelKind;
    await this.deletePanel(kind);
    const posted = await channel.send(this.panel(kind));
    this.store.setSetting(`${kind}_channel_id`, channel.id);
    this.store.setSetting(`${kind}_message_id`, posted.id);
    await interaction.reply(ephemeral("Das Panel steht. Änderungen erscheinen dort automatisch."));
  }

  /** Neue bekommen die Gast-Rolle (ohne Rechte), die Leitung entscheidet per Knopf, ob sie Mitglied sind. */
  private async askAboutNewMember(member: GuildMember): Promise<void> {
    if (member.guild.id !== this.config.guildId || member.user.bot) return;
    await member.roles.add(this.config.guestRoleId).catch((error: unknown) => console.warn("Gast-Rolle konnte nicht vergeben werden", error));
    const channel = await this.client.channels.fetch(this.config.leadershipChannelId);
    if (channel?.type !== ChannelType.GuildText) throw new Error("LEADERSHIP_CHANNEL_ID ist kein Textkanal");
    await channel.send(joinCard(member.id));
  }

  private async answerJoin(interaction: ButtonInteraction): Promise<void> {
    if (!this.isAdmin(interaction)) {
      await interaction.reply(ephemeral("Das darf nur die Leitung."));
      return;
    }
    const isMember = interaction.customId.startsWith(IDS.joinYes);
    const userId = interaction.customId.slice((isMember ? IDS.joinYes : IDS.joinNo).length);
    const guild = interaction.guild;
    const member = await guild?.members.fetch(userId).catch((error: unknown) => {
      if ((error as { code?: number }).code === RESTJSONErrorCodes.UnknownMember) return null;
      throw error;
    });
    if (!guild || !member) {
      await interaction.update({ ...joinCard(userId, { left: true }), attachments: [] });
      return;
    }
    if (isMember) {
      const role = guild.roles.cache.get(this.config.memberRoleId) ?? await guild.roles.fetch(this.config.memberRoleId);
      if (!role || role.permissions.any(STAFF_PERMISSIONS)) {
        await interaction.reply(ephemeral("Die Mitglieder-Rolle hat Team-Rechte oder fehlt. Die vergibt der Bot nicht."));
        return;
      }
      const alreadyMember = member.roles.cache.has(role.id);
      await member.roles.add(role);
      await member.roles.remove(this.config.guestRoleId).catch(() => undefined);
      if (!alreadyMember) await this.welcome(guild, userId);
    } else {
      await member.roles.add(this.config.guestRoleId);
    }
    await interaction.update({ ...joinCard(userId, { member: isMember, byUserId: interaction.user.id }), attachments: [] });
  }

  private async welcome(guild: Guild, userId: string): Promise<void> {
    const channel = await this.client.channels.fetch(this.config.welcomeChannelId).catch(() => null);
    if (channel?.type !== ChannelType.GuildText) {
      console.warn("WELCOME_CHANNEL_ID ist kein Textkanal, Begrüßung entfällt");
      return;
    }
    await channel.send(memberWelcome(userId, this.channelIds(guild))).catch((error: unknown) => console.warn("Begrüßung konnte nicht gesendet werden", error));
  }

  /** Kanal-Links für die Begrüßung: Namen aus der Struktur, auch wenn ein Emoji davorsteht. */
  private channelIds(guild: Guild): Map<string, string> {
    const ids = new Map<string, string>();
    for (const channel of guild.channels.cache.values()) {
      if (channel.type !== ChannelType.GuildText) continue;
      const name = channel.name.replace(/^[^a-z0-9]+/i, "");
      ids.set(name, channel.id);
    }
    return ids;
  }

  private async chooseSettlement(interaction: StringSelectMenuInteraction): Promise<void> {
    const value = interaction.values[0] ?? NO_SETTLEMENT;
    if (value === NO_SETTLEMENT) {
      this.store.setResidence(interaction.user.id, null);
      await interaction.update(this.panel("settlements"));
      return;
    }
    const settlement = this.store.getSettlement(Number(value));
    if (!settlement) {
      await interaction.reply(ephemeral("Dieses Settlement gibt es nicht mehr."));
      return;
    }
    const own = this.store.residences().find((residence) => residence.userId === interaction.user.id);
    await interaction.showModal(plotModal(settlement, own?.settlementId === settlement.id ? own.plot : null));
  }

  private async saveResidence(interaction: ModalSubmitInteraction): Promise<void> {
    const settlement = this.store.getSettlement(Number(interaction.customId.slice(IDS.plotModal.length)));
    const plot = parsePlot(interaction.fields.getTextInputValue(IDS.plotText));
    if (!settlement) {
      await interaction.reply(ephemeral("Dieses Settlement gibt es nicht mehr."));
      return;
    }
    if (!plot.ok) {
      await interaction.reply(ephemeral(plot.error));
      return;
    }
    const owner = plot.value === null ? null : this.store.plotOwner(settlement.id, plot.value);
    if (owner && owner !== interaction.user.id) {
      await interaction.reply(ephemeral(`${settlement.name} #${plot.value} ist schon vergeben an <@${owner}>. Stimmt die Nummer?`));
      return;
    }
    this.store.setResidence(interaction.user.id, settlement.id, plot.value);
    await interaction.reply(ephemeral(`Eingetragen: ${settlement.name}${plot.value === null ? "" : ` #${plot.value}`}.`));
    await this.refreshPanel("settlements");
  }

  private async openAmount(interaction: StringSelectMenuInteraction): Promise<void> {
    const item = this.store.getItem(Number(interaction.values[0]));
    if (!item) {
      await interaction.reply(ephemeral("Dieses Item gibt es nicht mehr."));
      return;
    }
    await interaction.showModal(amountModal(item, interaction.user.id, this.store.getAmount(item.id, interaction.user.id)));
  }

  private async saveAmount(interaction: ModalSubmitInteraction): Promise<void> {
    const item = this.store.getItem(Number(interaction.customId.slice(IDS.amountModal.length)));
    const amount = parseAmount(interaction.fields.getTextInputValue(IDS.amountText));
    if (!item) {
      await interaction.reply(ephemeral("Dieses Item gibt es nicht mehr."));
      return;
    }
    if (amount === null) {
      await interaction.reply(ephemeral("Bitte eine ganze Zahl von 0 bis 99999 eintragen."));
      return;
    }
    const holder = interaction.fields.getSelectedUsers(IDS.amountUser, true).first();
    if (!holder || holder.bot) {
      await interaction.reply(ephemeral("Bitte eine Person aus dem Clan wählen."));
      return;
    }
    if (holder.id !== interaction.user.id && !this.isAdmin(interaction)) {
      await interaction.reply(ephemeral("Für andere darf nur die Leitung eintragen."));
      return;
    }
    this.store.setAmount(item.id, holder.id, amount);
    await interaction.reply(ephemeral(amount ? `Eingetragen: ${amount} × ${item.name} bei <@${holder.id}>.` : `<@${holder.id}> ist bei ${item.name} ausgetragen.`));
    await this.refreshStock();
  }

  private async openSettlements(interaction: ButtonInteraction): Promise<void> {
    await interaction.showModal(settlementsModal(this.store.settlements()));
  }

  private async openItems(interaction: ButtonInteraction): Promise<void> {
    await interaction.showModal(itemsModal(this.store.items()));
  }

  private async saveSettlements(interaction: ModalSubmitInteraction): Promise<void> {
    const parsed = parseSettlements(interaction.fields.getTextInputValue(IDS.listText));
    if (!parsed.ok) {
      await interaction.reply(ephemeral(parsed.error));
      return;
    }
    this.store.syncSettlements(parsed.value);
    await interaction.reply(ephemeral("Die Settlements sind gespeichert."));
    await this.refreshPanel("settlements");
  }

  private async saveItems(interaction: ModalSubmitInteraction): Promise<void> {
    const parsed = parseItems(interaction.fields.getTextInputValue(IDS.listText));
    if (!parsed.ok) {
      await interaction.reply(ephemeral(parsed.error));
      return;
    }
    this.store.syncItems(parsed.value);
    await interaction.reply(ephemeral("Die Items sind gespeichert."));
    await this.refreshStock();
  }

  private async savePlan(interaction: ModalSubmitInteraction): Promise<void> {
    const today = berlinToday();
    const parsed = parsePlan(interaction.fields.getTextInputValue(IDS.listText), today);
    if (!parsed.ok) {
      await interaction.reply(ephemeral(parsed.error));
      return;
    }
    this.store.replacePlan(parsed.value.filter((entry) => entry.day >= today));
    await interaction.reply(ephemeral("Der Plan ist gespeichert."));
    await this.refreshPanel("info");
  }

  private async saveNotes(interaction: ModalSubmitInteraction): Promise<void> {
    this.store.setSetting("info_notes", interaction.fields.getTextInputValue(IDS.notesText).trim() || null);
    await interaction.reply(ephemeral("Die Hinweise sind gespeichert."));
    await this.refreshPanel("info");
  }

  private panel(kind: PanelKind) {
    return renderPanel(kind, this.store);
  }

  /** Der Bestand steht im Bestands-Panel und als "Wer lagert was" im Info-Panel. */
  private async refreshStock(): Promise<void> {
    await Promise.all([this.refreshPanel("bestand"), this.refreshPanel("info")]);
  }

  private async panelChannel(kind: PanelKind) {
    const channelId = this.store.getSetting(`${kind}_channel_id`);
    const channel = channelId ? await this.client.channels.fetch(channelId).catch(() => null) : null;
    return channel?.type === ChannelType.GuildText ? channel : null;
  }

  private async refreshPanel(kind: PanelKind): Promise<void> {
    const messageId = this.store.getSetting(`${kind}_message_id`);
    const channel = await this.panelChannel(kind);
    if (!channel || !messageId) return;
    await channel.messages.edit(messageId, this.panel(kind)).catch((error: unknown) => console.warn("Panel konnte nicht aktualisiert werden", error));
  }

  private async deletePanel(kind: PanelKind): Promise<void> {
    const messageId = this.store.getSetting(`${kind}_message_id`);
    if (!messageId) return;
    const channel = await this.panelChannel(kind);
    await channel?.messages.delete(messageId).catch(() => undefined);
    this.store.setSetting(`${kind}_message_id`, null);
  }

  /** Wer den Server verlassen hat, wird vergessen. Der Bot braucht dafür keinen privilegierten Intent. */
  private async forgetLeavers(): Promise<void> {
    const guild = await this.client.guilds.fetch(this.config.guildId);
    let forgotten = 0;
    for (const userId of this.store.userIds()) {
      try {
        await guild.members.fetch(userId);
      } catch (error) {
        if ((error as { code?: number }).code !== RESTJSONErrorCodes.UnknownMember) continue;
        this.store.forgetUser(userId);
        forgotten++;
      }
    }
    if (forgotten) await Promise.all([this.refreshPanel("settlements"), this.refreshStock()]);
  }
}
