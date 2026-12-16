import assert from "node:assert/strict";
import { test } from "node:test";
import { bestandPanel, infoPanel, settlementPanel } from "../dist/panels.js";

const text = (panel) => JSON.stringify(panel.components.map((component) => component.toJSON()));
const ID_A = "111111111111111111";
const ID_B = "222222222222222222";

test("Settlement-Panel gruppiert nach Stufe, zeigt Platz und pingt niemanden", () => {
  const panel = settlementPanel(
    [{ id: 1, name: "Dustbowl", tier: 1 }, { id: 2, name: "Highlands", tier: 3 }, { id: 3, name: "Fallrock", tier: 2 }],
    [{ userId: ID_A, settlementId: 2, plot: 23 }, { userId: ID_B, settlementId: 2, plot: null }]
  );
  const json = text(panel);
  assert.match(json, /Highlands\*\* · 2/);
  assert.match(json, new RegExp(`\\*\\*#23\\*\\* <@${ID_A}>`));
  assert.match(json, /leer: Dustbowl/);
  assert.ok(json.indexOf("Stufe 1") < json.indexOf("Stufe 2") && json.indexOf("Stufe 2") < json.indexOf("Stufe 3"));
  assert.deepEqual(panel.allowedMentions, { parse: [] });
});

test("Settlement-Panel ohne Settlements hat kein Auswahlmenü", () => {
  assert.doesNotMatch(text(settlementPanel([], [])), /cl:settle"/);
});

test("Bestands-Panel summiert, vergleicht mit dem Soll und nennt den Hauptlagerort zuerst", () => {
  const panel = bestandPanel(
    [{ id: 1, name: "Decoder", target: 10 }, { id: 2, name: "Seil", target: null }],
    [{ itemId: 1, userId: ID_A, amount: 4 }, { itemId: 1, userId: ID_B, amount: 6 }]
  );
  const json = text(panel);
  assert.match(json, /Decoder\*\* · 10 von 10 ✅/);
  assert.match(json, /🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩 100 %/);
  assert.match(json, /Seil\*\* · 0/);
  assert.match(json, new RegExp(`📦 <@${ID_B}> \\*\\*6\\*\\*`));
  assert.match(json, new RegExp(`außerdem bei <@${ID_A}> 4`));
});

test("Lange Listen passen in die Nachricht", () => {
  const items = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: `Item ${index}`, target: null }));
  const holdings = items.flatMap((item) => Array.from({ length: 30 }, (_, user) => ({ itemId: item.id, userId: String(100000000000000000 + user), amount: 1 })));
  const content = panelContent(bestandPanel(items, holdings));
  assert.ok(content.length <= 4000);
});

function panelContent(panel) {
  return panel.components.flatMap((component) => component.toJSON().components).filter((part) => part.type === 10).map((part) => part.content).join("");
}

test("Info-Panel: Lager nach Person, Plan der nächsten Tage, Hinweise", () => {
  const items = [{ id: 1, name: "Decoder", target: null }, { id: 2, name: "Seil", target: null }];
  const holdings = [{ itemId: 1, userId: ID_A, amount: 38 }, { itemId: 2, userId: ID_A, amount: 12 }, { itemId: 1, userId: ID_B, amount: 4 }];
  const plan = [
    { id: 1, day: "2026-12-09", time: "20:00", text: "Raid Highlands" },
    { id: 2, day: "2026-12-10", time: "", text: "Farmen" },
    { id: 3, day: "2026-12-30", time: "", text: "zu weit weg" }
  ];
  const panel = infoPanel(items, holdings, plan, "Ziel: 50 Decoder", "2026-12-09");
  const json = text(panel);
  assert.match(json, new RegExp(`<@${ID_A}> · Decoder \\*\\*38\\*\\* · Seil \\*\\*12\\*\\*`));
  assert.ok(json.indexOf(`<@${ID_A}>`) < json.indexOf(`<@${ID_B}>`));
  assert.match(json, /Mi 09\.12\.\*\* · heute/);
  assert.match(json, /\*\*20:00\*\* Raid Highlands/);
  assert.match(json, /morgen/);
  assert.doesNotMatch(json, /zu weit weg/);
  assert.match(json, /Ziel: 50 Decoder/);
  assert.deepEqual(panel.allowedMentions, { parse: [] });
});

test("Info-Panel ohne Daten zeigt Platzhalter und keine Hinweis-Karte", () => {
  const json = text(infoPanel([], [], [], "", "2026-12-09"));
  assert.match(json, /Noch nichts eingetragen/);
  assert.match(json, /Nichts geplant/);
  assert.doesNotMatch(json, /Hinweise\\n/);
});

test("Beitritts-Karte hat Ja/Nein mit der Person in der ID, nach der Antwort keine Knöpfe", async () => {
  const { joinCard, welcomeMessage } = await import("../dist/panels.js");
  const open = text(joinCard(ID_A));
  assert.match(open, new RegExp(`cl:join:yes:${ID_A}`));
  assert.match(open, new RegExp(`cl:join:no:${ID_A}`));
  const done = joinCard(ID_A, { member: true, byUserId: ID_B });
  assert.doesNotMatch(text(done), /cl:join/);
  assert.match(text(joinCard(ID_A, { member: false, byUserId: ID_B })), /bleibt Gast/);
  assert.match(text(joinCard(ID_A, { left: true })), /verlassen/);
  assert.deepEqual(done.allowedMentions, { parse: [] });
  assert.match(text(welcomeMessage(ID_A)), new RegExp(`<@${ID_A}>`));
  assert.deepEqual(welcomeMessage(ID_A).allowedMentions, { parse: [] });
});
