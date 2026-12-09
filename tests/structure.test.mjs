import assert from "node:assert/strict";
import { test } from "node:test";
import { CATEGORIES, categoryOverwrites, channelOverwrites, ROLES } from "../dist/structure.js";

const category = (name) => CATEGORIES.find((entry) => entry.name === name);
const channel = (categoryName, name) => category(categoryName).channels.find((entry) => entry.name === name);
const overwrite = (list, who) => list.find((entry) => entry.who === who);

test("Namen sind eindeutig und keine Rolle bekommt mehr als nötig", () => {
  assert.equal(new Set(ROLES.map((role) => role.name)).size, ROLES.length);
  for (const spec of CATEGORIES) assert.equal(new Set(spec.channels.map((entry) => entry.name)).size, spec.channels.length);
  const forbidden = ["Administrator", "BanMembers", "KickMembers", "MentionEveryone", "ManageRoles", "ManageChannels", "ManageGuild"];
  for (const role of ROLES) assert.deepEqual(role.permissions.filter((permission) => forbidden.includes(permission)), []);
});

test("Gäste sehen nur START, #allgemein und die Lobby", () => {
  const sees = (spec, entry) => {
    const list = channelOverwrites(spec, entry);
    return overwrite(list, "gast")?.allow.includes("ViewChannel") ?? false;
  };
  const visible = CATEGORIES.flatMap((spec) => spec.channels.filter((entry) => sees(spec, entry)).map((entry) => entry.name));
  assert.deepEqual(visible.sort(), ["Lobby", "allgemein", "ankuendigungen", "regeln", "willkommen"]);
});

test("Die Leitungs-Kategorie sieht nur die Leitung", () => {
  for (const entry of category("LEITUNG").channels) {
    const list = channelOverwrites(category("LEITUNG"), entry);
    assert.deepEqual(list.filter((item) => item.allow.includes("ViewChannel") && item.who !== "bot").map((item) => item.who), ["leitung"]);
    assert.ok(overwrite(list, "everyone").deny.includes("ViewChannel"));
  }
});

test("Schreibgeschützte Kanäle: alle lesen, nur die Leitung und der Bot schreiben", () => {
  const list = channelOverwrites(category("START"), channel("START", "ankuendigungen"));
  assert.ok(overwrite(list, "everyone").deny.includes("SendMessages"));
  assert.ok(overwrite(list, "leitung").allow.includes("SendMessages"));
  assert.ok(overwrite(list, "bot").allow.includes("SendMessages"));
  assert.equal(overwrite(channelOverwrites(category("CLAN"), channel("CLAN", "allgemein")), "everyone").deny.includes("SendMessages"), false);
});

test("Die Rechte der Kategorie werden durch einen Kanal nicht verändert", () => {
  channelOverwrites(category("START"), channel("START", "regeln"));
  assert.deepEqual(overwrite(categoryOverwrites(category("START")), "everyone").deny, ["ViewChannel"]);
});

test("Pro Rolle gibt es genau einen Eintrag", () => {
  for (const spec of CATEGORIES) {
    for (const entry of spec.channels) {
      const who = channelOverwrites(spec, entry).map((item) => item.who);
      assert.equal(new Set(who).size, who.length);
    }
  }
});

test("Embed-Kanäle: nur der Bot schreibt, auch die Leitung nicht, keine Threads", () => {
  const botOnly = CATEGORIES.flatMap((spec) => spec.channels.filter((entry) => entry.botOnly).map((entry) => ({ spec, entry })));
  assert.deepEqual(botOnly.map(({ entry }) => entry.name).sort(), ["bestand", "info", "regeln", "settlements", "willkommen"]);
  for (const { spec, entry } of botOnly) {
    const list = channelOverwrites(spec, entry);
    for (const permission of ["SendMessages", "CreatePublicThreads", "CreatePrivateThreads", "SendMessagesInThreads"]) assert.ok(overwrite(list, "everyone").deny.includes(permission));
    assert.equal(overwrite(list, "leitung").allow.includes("SendMessages"), false);
    assert.ok(overwrite(list, "bot").allow.includes("SendMessages"));
  }
});

test("Jeder Textkanal hat ein Thema in einer Zeile", () => {
  for (const spec of CATEGORIES) {
    for (const entry of spec.channels.filter((item) => item.kind === "text")) {
      assert.ok(entry.topic && entry.topic.length <= 120 && !entry.topic.includes("\n"), entry.name);
    }
  }
});
