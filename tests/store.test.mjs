import assert from "node:assert/strict";
import { test } from "node:test";
import { Store } from "../dist/store.js";

const ID_A = "111111111111111111";
const ID_B = "222222222222222222";

test("Settlements abgleichen: Bekannte behalten ihre Mitglieder, gestrichene verlieren sie", () => {
  const store = new Store(":memory:");
  store.syncSettlements(["Nord", "Süd"]);
  const [nord, sued] = store.settlements();
  store.setResidence(ID_A, nord.id);
  store.setResidence(ID_B, sued.id);

  store.syncSettlements(["Süd", "Ost", "nord"]);
  assert.deepEqual(store.settlements().map((settlement) => settlement.name), ["Süd", "Ost", "nord"]);
  assert.equal(store.settlements()[2].id, nord.id);
  assert.equal(store.residences().length, 2);

  store.syncSettlements(["Ost"]);
  assert.deepEqual(store.residences(), []);
  store.close();
});

test("Wechseln und Austragen", () => {
  const store = new Store(":memory:");
  store.syncSettlements(["Nord", "Süd"]);
  const [nord, sued] = store.settlements();
  store.setResidence(ID_A, nord.id);
  store.setResidence(ID_A, sued.id);
  assert.deepEqual(store.residences().map((residence) => ({ ...residence })), [{ userId: ID_A, settlementId: sued.id }]);
  store.setResidence(ID_A, null);
  assert.deepEqual(store.residences(), []);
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
  store.syncSettlements(["Nord"]);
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
