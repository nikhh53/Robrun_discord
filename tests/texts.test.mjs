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
