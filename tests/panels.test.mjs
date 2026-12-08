import assert from "node:assert/strict";
import { test } from "node:test";
import { bestandPanel, settlementPanel } from "../dist/panels.js";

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
