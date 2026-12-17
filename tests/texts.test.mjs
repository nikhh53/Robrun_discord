import assert from "node:assert/strict";
import { test } from "node:test";
import { rulesMessage, welcomeMessage } from "../dist/texts.js";

const content = (message) => message.components.flatMap((component) => component.toJSON().components).filter((part) => part.type === 10).map((part) => part.content).join("\n");
const ids = new Map([["regeln", "123456789012345678"], ["info", "223456789012345678"]]);

test("Willkommen und Regeln passen in eine Nachricht, pingen niemanden und haben ihr Banner", () => {
  for (const [message, file] of [[welcomeMessage(), "welcome.png"], [rulesMessage(), "rules.png"]]) {
    assert.ok(content(message).length < 4000);
    assert.deepEqual(message.allowedMentions, { parse: [] });
    assert.equal(message.files.length, 1);
    assert.equal(message.files[0].name, file);
    assert.match(JSON.stringify(message.components.map((component) => component.toJSON())), new RegExp(`attachment://${file}`));
  }
  assert.match(content(welcomeMessage()), /nicht mit dem Entwickler von Rob Run verbunden/);
  assert.match(content(rulesMessage()), /kein Cheaten/);
});

test("Willkommen verlinkt Kanäle, solange die ID bekannt ist, sonst als Text", () => {
  assert.match(content(welcomeMessage(ids)), /<#123456789012345678>/);
  assert.match(content(welcomeMessage(ids)), /<#223456789012345678>/);
  assert.match(content(welcomeMessage()), /\*\*#regeln\*\*/);
});

test("Willkommen listet jeden Kanal mit Thema, aber nicht die Leitung", () => {
  const text = content(welcomeMessage());
  for (const name of ["willkommen", "regeln", "info", "settlements", "bestand", "allgemein", "run-planung", "tipps-und-routen"]) assert.match(text, new RegExp(`\\*\\*#${name}\\*\\* · `));
  assert.doesNotMatch(text, /#mod-log/);
  assert.doesNotMatch(text, /#leitung/);
});

test("Beitritts-Karte hat Ja/Nein mit der Person in der ID und ihr Banner, nach der Antwort keine Knöpfe", async () => {
  const { joinCard } = await import("../dist/texts.js");
  const A = "111111111111111111";
  const B = "222222222222222222";
  const json = (message) => JSON.stringify(message.components.map((component) => component.toJSON()));
  const open = joinCard(A);
  assert.match(json(open), new RegExp(`cl:join:yes:${A}`));
  assert.match(json(open), new RegExp(`cl:join:no:${A}`));
  assert.equal(open.files[0].name, "beitritt.png");
  const yes = joinCard(A, { member: true, byUserId: B });
  const no = joinCard(A, { member: false, byUserId: B });
  assert.doesNotMatch(json(yes), /cl:join/);
  assert.equal(yes.files[0].name, "mitglied.png");
  assert.equal(no.files[0].name, "gast.png");
  assert.match(json(no), /bleibt \*\*Gast\*\*/);
  assert.match(json(joinCard(A, { left: true })), /verlassen/);
  for (const message of [open, yes, no]) assert.deepEqual(message.allowedMentions, { parse: [] });
});

test("Begrüßung nach Ja pingt niemanden, nennt die Person und hat ihr Banner", async () => {
  const { memberWelcome } = await import("../dist/texts.js");
  const message = memberWelcome("111111111111111111", new Map([["settlements", "323456789012345678"]]));
  assert.match(content(message), /<@111111111111111111>/);
  assert.match(content(message), /<#323456789012345678>/);
  assert.ok(content(message).length < 4000);
  assert.equal(message.files[0].name, "willkommen-mitglied.png");
  assert.deepEqual(message.allowedMentions, { parse: [] });
});
