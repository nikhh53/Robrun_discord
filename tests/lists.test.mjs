import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SETTLEMENTS, parseAmount, parseItems, parsePlan, parsePlot, parseSettlements } from "../dist/lists.js";

test("Settlements: Name und Stufe pro Zeile", () => {
  assert.deepEqual(parseSettlements("  Highlands | 3 \n\nDustbowl | T1\n"), { ok: true, value: [{ name: "Highlands", tier: 3 }, { name: "Dustbowl", tier: 1 }] });
  assert.equal(parseSettlements("").ok, true);
});

test("Settlements: fehlende Stufe, doppelte, zu lange und zu viele werden abgelehnt", () => {
  assert.equal(parseSettlements("Nord").ok, false);
  assert.equal(parseSettlements("Nord | 4").ok, false);
  assert.equal(parseSettlements("Nord | 1\nnord | 2").ok, false);
  assert.equal(parseSettlements(`${"x".repeat(41)} | 1`).ok, false);
  assert.equal(parseSettlements(Array.from({ length: 26 }, (_, index) => `S${index} | 1`).join("\n")).ok, false);
});

test("Die Vorbelegung ist selbst eine gültige Liste", () => {
  const text = DEFAULT_SETTLEMENTS.map((settlement) => `${settlement.name} | ${settlement.tier}`).join("\n");
  assert.deepEqual(parseSettlements(text), { ok: true, value: DEFAULT_SETTLEMENTS });
});

test("Platznummer: leer, mit Raute oder 1 bis 999", () => {
  assert.deepEqual(parsePlot(""), { ok: true, value: null });
  assert.deepEqual(parsePlot(" #23 "), { ok: true, value: 23 });
  for (const bad of ["0", "-1", "abc", "1000", "2.5"]) assert.equal(parsePlot(bad).ok, false);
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

test("Plan: Datum, optionale Uhrzeit und Text pro Zeile", () => {
  assert.deepEqual(parsePlan("10.12. 20:00 | Raid Highlands\n11.12 | Farmen", "2026-12-09"), {
    ok: true,
    value: [{ day: "2026-12-10", time: "20:00", text: "Raid Highlands" }, { day: "2026-12-11", time: "", text: "Farmen" }]
  });
  assert.deepEqual(parsePlan("9.1. 8:05 | Früh", "2026-12-09").value, [{ day: "2027-01-09", time: "08:05", text: "Früh" }]);
});

test("Plan: ungültiges Datum, Uhrzeit oder leerer Text werden abgelehnt", () => {
  for (const bad of ["31.02. | x", "10.12. 25:00 | x", "10.12. |", "morgen | x", `10.12. | ${"x".repeat(121)}`]) assert.equal(parsePlan(bad, "2026-12-09").ok, false);
});
