import assert from "node:assert/strict";
import { test } from "node:test";
import { loadConfig } from "../dist/config.js";

const env = {
  DISCORD_TOKEN: "x".repeat(60),
  DISCORD_CLIENT_ID: "111111111111111111",
  DISCORD_GUILD_ID: "222222222222222222",
  ADMIN_ROLE_ID: "333333333333333333",
  MEMBER_ROLE_ID: "444444444444444444",
  GUEST_ROLE_ID: "555555555555555555",
  LEADERSHIP_CHANNEL_ID: "1580187727024881737",
  WELCOME_CHANNEL_ID: "666666666666666666"
};

test("Konfiguration wird gelesen", () => {
  const config = loadConfig(env);
  assert.equal(config.memberRoleId, env.MEMBER_ROLE_ID);
  assert.equal(config.databasePath, "/data/clanbot.db");
});

test("Fehlende oder falsche Werte werden abgelehnt", () => {
  assert.throws(() => loadConfig({ ...env, DISCORD_TOKEN: "" }), /DISCORD_TOKEN/);
  assert.throws(() => loadConfig({ ...env, MEMBER_ROLE_ID: "abc" }), /MEMBER_ROLE_ID/);
  assert.throws(() => loadConfig({ ...env, LEADERSHIP_CHANNEL_ID: "" }), /LEADERSHIP_CHANNEL_ID/);
});
