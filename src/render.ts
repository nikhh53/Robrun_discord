import { berlinToday } from "./dates.js";
import { bestandPanel, infoPanel, settlementPanel } from "./panels.js";
import type { PanelKind, Store } from "./store.js";

/** Baut den aktuellen Stand eines Panels aus der Datenbank. */
export function renderPanel(kind: PanelKind, store: Store) {
  if (kind === "settlements") return settlementPanel(store.settlements(), store.residences());
  if (kind === "bestand") return bestandPanel(store.items(), store.holdings());
  const today = berlinToday();
  return infoPanel(store.items(), store.holdings(), store.planFrom(today), store.getSetting("info_notes") ?? "", today);
}
