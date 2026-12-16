const SNOWFLAKE = /^\d{17,20}$/;

export interface Config {
  token: string;
  clientId: string;
  guildId: string;
  databasePath: string;
  /** Leitung: legt Panels an und verwaltet Settlements und Items. */
  adminRoleId: string;
  /** Clan-Mitglieder: dürfen sich eintragen. Die Leitung darf immer. */
  memberRoleId: string;
  /** Eingeladene vor der Aufnahme. Bei "Nein" bleibt die Person hier. */
  guestRoleId: string;
  /** Leitungs-Kanal: hier fragt der Bot bei jedem Neuen, ob er Mitglied ist. */
  leadershipChannelId: string;
  /** Hier begrüßt der Bot neue Mitglieder, nachdem die Leitung "Ja" gedrückt hat. */
  welcomeChannelId: string;
}

function snowflake(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim() ?? "";
  if (!SNOWFLAKE.test(value)) throw new Error(`${name} muss eine Discord-ID sein`);
  return value;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const token = env.DISCORD_TOKEN?.trim() ?? "";
  if (token.length < 50) throw new Error("DISCORD_TOKEN fehlt");
  return {
    token,
    clientId: snowflake(env, "DISCORD_CLIENT_ID"),
    guildId: snowflake(env, "DISCORD_GUILD_ID"),
    adminRoleId: snowflake(env, "ADMIN_ROLE_ID"),
    memberRoleId: snowflake(env, "MEMBER_ROLE_ID"),
    guestRoleId: snowflake(env, "GUEST_ROLE_ID"),
    leadershipChannelId: snowflake(env, "LEADERSHIP_CHANNEL_ID"),
    welcomeChannelId: snowflake(env, "WELCOME_CHANNEL_ID"),
    databasePath: env.DATABASE_PATH?.trim() || "/data/clanbot.db"
  };
}
