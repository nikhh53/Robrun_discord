import assert from "node:assert/strict";
import { test } from "node:test";
import { Store } from "../dist/store.js";

const ID_A = "111111111111111111";
const ID_B = "222222222222222222";

test("Settlements abgleichen: Bekannte behalten ihre Mitglieder, gestrichene verlieren sie", () => {
  const store = new Store(":memory:");
  store.syncSettlements([{ name: "Nord", tier: 1 }, { name: "Süd", tier: 2 }]);
  const [nord, sued] = store.settlements();
  store.setResidence(ID_A, nord.id, 23);
  store.setResidence(ID_B, sued.id);

  store.syncSettlements([{ name: "Süd", tier: 2 }, { name: "Ost", tier: 3 }, { name: "nord", tier: 2 }]);
  assert.deepEqual(store.settlements().map((settlement) => [settlement.name, settlement.tier]), [["Süd", 2], ["nord", 2], ["Ost", 3]]);
  assert.equal(store.residences().length, 2);
  assert.equal(store.residences().find((residence) => residence.userId === ID_A).plot, 23);

  store.syncSettlements([{ name: "Ost", tier: 3 }]);
  assert.deepEqual(store.residences(), []);
  store.close();
});

test("Wechseln, Platz ändern und Austragen", () => {
  const store = new Store(":memory:");
  store.syncSettlements([{ name: "Nord", tier: 1 }, { name: "Süd", tier: 2 }]);
  const [nord, sued] = store.settlements();
  store.setResidence(ID_A, nord.id, 5);
  store.setResidence(ID_A, sued.id, 7);
  assert.deepEqual(store.residences().map((residence) => ({ ...residence })), [{ userId: ID_A, settlementId: sued.id, plot: 7 }]);
  store.setResidence(ID_A, null);
  assert.deepEqual(store.residences(), []);
  store.close();
});

test("Ein Platz gehört nur einer Person, ohne Platznummer gibt es keine Grenze", () => {
  const store = new Store(":memory:");
  store.syncSettlements([{ name: "Nord", tier: 1 }, { name: "Süd", tier: 1 }]);
  const [nord, sued] = store.settlements();
  store.setResidence(ID_A, nord.id, 23);
  assert.equal(store.plotOwner(nord.id, 23), ID_A);
  assert.equal(store.plotOwner(sued.id, 23), null);
  assert.throws(() => store.setResidence(ID_B, nord.id, 23));
  store.setResidence(ID_B, sued.id, 23);
  store.setResidence(ID_A, nord.id);
  store.setResidence(ID_B, nord.id);
  assert.equal(store.residences().length, 2);
  store.close();
});

test("Mengen setzen, überschreiben und mit 0 austragen", () => {
  const store = new Store(":memory:");
  store.syncItems([{ name: "Decoder", target: 10 }, { name: "Seil", target: null }]);
  const [decoder] = store.items();
  store.setAmount(decoder.id, ID_A, 3);
  store.setAmount(decoder.id, ID_A, 5);
  store.setAmount(decoder.id, ID_B, 2);
  assert.equal(store.getAmount(decoder.id, ID_A), 5);
  assert.equal(store.holdings().length, 2);
  store.setAmount(decoder.id, ID_A, 0);
  assert.equal(store.getAmount(decoder.id, ID_A), 0);
  assert.equal(store.holdings().length, 1);
  store.close();
});

test("Items abgleichen: Bekannte behalten ihre Mengen, gestrichene verlieren sie", () => {
  const store = new Store(":memory:");
  store.syncItems([{ name: "Decoder", target: 10 }, { name: "Seil", target: null }]);
  const [decoder, seil] = store.items();
  store.setAmount(decoder.id, ID_A, 4);
  store.setAmount(seil.id, ID_A, 1);

  store.syncItems([{ name: "decoder", target: 20 }]);
  assert.deepEqual(store.items().map((item) => ({ ...item })), [{ id: decoder.id, name: "decoder", target: 20 }]);
  assert.deepEqual(store.holdings().map((holding) => ({ ...holding })), [{ itemId: decoder.id, userId: ID_A, amount: 4 }]);
  store.close();
});

test("Vergessen löscht Settlement und Mengen einer Person", () => {
  const store = new Store(":memory:");
  store.syncSettlements([{ name: "Nord", tier: 1 }]);
  store.syncItems([{ name: "Decoder", target: null }]);
  store.setResidence(ID_A, store.settlements()[0].id);
  store.setAmount(store.items()[0].id, ID_A, 3);
  store.setAmount(store.items()[0].id, ID_B, 1);
  assert.deepEqual(store.userIds().sort(), [ID_A, ID_B]);
  store.forgetUser(ID_A);
  assert.deepEqual(store.userIds(), [ID_B]);
  assert.deepEqual(store.residences(), []);
  store.close();
});

test("Einstellungen setzen und wieder entfernen", () => {
  const store = new Store(":memory:");
  store.setSetting("bestand_message_id", "1");
  store.setSetting("bestand_message_id", "2");
  assert.equal(store.getSetting("bestand_message_id"), "2");
  store.setSetting("bestand_message_id", null);
  assert.equal(store.getSetting("bestand_message_id"), null);
  store.close();
});

test("Plan: ab einem Tag, nach Tag und Uhrzeit, ersetzbar", () => {
  const store = new Store(":memory:");
  store.replacePlan([
    { day: "2026-12-11", time: "", text: "Farmen" },
    { day: "2026-12-10", time: "20:00", text: "Raid" },
    { day: "2026-12-10", time: "18:00", text: "Treffen" },
    { day: "2026-12-01", time: "", text: "alt" }
  ]);
  assert.deepEqual(store.planFrom("2026-12-10").map((entry) => entry.text), ["Treffen", "Raid", "Farmen"]);
  store.replacePlan([]);
  assert.deepEqual(store.planFrom("2026-01-01"), []);
  store.close();
});
