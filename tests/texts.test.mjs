import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesMessage, welcomeMessage } from "../dist/texts.js";

const content = (message) => message.components[0].toJSON().components.map((part) => part.content).join("");

test("Willkommen und Regeln passen in eine Nachricht und pingen niemanden", () => {
  for (const message of [welcomeMessage(), rulesMessage()]) {
    assert.ok(content(message).length < 4000);
    assert.deepEqual(message.allowedMentions, { parse: [] });
  }
  assert.match(content(welcomeMessage()), /nicht mit dem Entwickler von Rob Run verbunden/);
  assert.match(content(rulesMessage()), /Kein Cheaten/);
});

test("Willkommen listet jeden Kanal mit Thema, aber nicht die Leitung", () => {
  const text = content(welcomeMessage());
  for (const name of ["willkommen", "regeln", "info", "settlements", "bestand", "allgemein", "run-planung", "tipps-und-routen"]) assert.match(text, new RegExp(`#${name}\\*\\*:`));
  assert.doesNotMatch(text, /#mod-log/);
  assert.doesNotMatch(text, /#leitung/);
});
