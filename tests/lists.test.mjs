import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAmount, parseItems, parseSettlements } from "../dist/lists.js";

test("Settlements: eine pro Zeile, Leerzeilen fallen weg", () => {
  assert.deepEqual(parseSettlements("  Nord \n\nSüd\n"), { ok: true, value: ["Nord", "Süd"] });
  assert.equal(parseSettlements("").ok, true);
});

test("Settlements: doppelte, zu lange und zu viele werden abgelehnt", () => {
  assert.equal(parseSettlements("Nord\nnord").ok, false);
  assert.equal(parseSettlements("x".repeat(41)).ok, false);
  assert.equal(parseSettlements(Array.from({ length: 26 }, (_, index) => `S${index}`).join("\n")).ok, false);
});

test("Items: Name mit und ohne Soll", () => {
  assert.deepEqual(parseItems("Decoder | 10\nSeil"), { ok: true, value: [{ name: "Decoder", target: 10 }, { name: "Seil", target: null }] });
});

test("Items: ungültiges Soll und fehlender Name werden abgelehnt", () => {
  assert.equal(parseItems("Decoder | viele").ok, false);
  assert.equal(parseItems("Decoder | 0").ok, false);
  assert.equal(parseItems("| 5").ok, false);
  assert.equal(parseItems("Decoder | 1 | 2").ok, false);
});

test("Menge: nur ganze Zahlen von 0 bis 99999", () => {
  assert.equal(parseAmount(" 12 "), 12);
  assert.equal(parseAmount("0"), 0);
  for (const bad of ["", "-1", "1.5", "abc", "100000"]) assert.equal(parseAmount(bad), null);
});
