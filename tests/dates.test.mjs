import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, berlinToday, formatDay, resolveDay } from "../dist/dates.js";

test("Tage rechnen und formatieren", () => {
  assert.equal(addDays("2026-12-30", 3), "2027-01-02");
  assert.equal(formatDay("2026-12-09"), "Mi 09.12.");
});

test("Der Tag kippt in deutscher Zeit, nicht in UTC", () => {
  assert.equal(berlinToday(new Date("2026-12-09T23:30:00Z")), "2026-12-10");
});

test("Datum ohne Jahr: dieses Jahr, weit zurückliegend das nächste, Ungültiges null", () => {
  assert.equal(resolveDay(10, 12, "2026-12-09"), "2026-12-10");
  assert.equal(resolveDay(5, 12, "2026-12-09"), "2026-12-05");
  assert.equal(resolveDay(9, 1, "2026-12-09"), "2027-01-09");
  assert.equal(resolveDay(31, 2, "2026-12-09"), null);
  assert.equal(resolveDay(29, 2, "2027-01-05"), null);
});
