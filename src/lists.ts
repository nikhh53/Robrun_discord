import { resolveDay } from "./dates.js";

export const NAME_MAX_LENGTH = 40;
export const LIST_MAX_ENTRIES = 25;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

export interface SettlementInput {
  name: string;
  tier: number;
}

export const TIERS = [1, 2, 3] as const;
export const PLOT_MAX = 999;

/** Die Distrikte der Spielkarte, als Vorbelegung, solange noch keine Liste gespeichert ist. */
export const DEFAULT_SETTLEMENTS: SettlementInput[] = [
  ...["Dustbowl", "Redstone", "Fairfield", "Loneford", "Rustvale", "Cascadas"].map((name) => ({ name, tier: 1 })),
  ...["Rivertown", "Fallrock", "El Peso"].map((name) => ({ name, tier: 2 })),
  { name: "Highlands", tier: 3 }
];

export interface PlanInput {
  day: string;
  /** "HH:MM" oder leer. */
  time: string;
  text: string;
}

export const PLAN_MAX_ENTRIES = 40;
export const PLAN_TEXT_MAX_LENGTH = 120;
export const NOTES_MAX_LENGTH = 800;

export interface ItemInput {
  name: string;
  target: number | null;
}

function lines(text: string): string[] {
  return text.split("\n").map((line) => line.trim()).filter(Boolean);
}

function checkNames(names: string[]): string | null {
  if (names.length > LIST_MAX_ENTRIES) return `Es sind höchstens ${LIST_MAX_ENTRIES} Einträge möglich.`;
  const lower = names.map((name) => name.toLowerCase());
  if (new Set(lower).size !== lower.length) return "Jeder Name darf nur einmal vorkommen.";
  if (names.some((name) => name.length > NAME_MAX_LENGTH)) return `Ein Name darf höchstens ${NAME_MAX_LENGTH} Zeichen lang sein.`;
  return null;
}

/** Ein Settlement pro Zeile mit Stufe: "Highlands | 3" (auch "T3"). */
export function parseSettlements(text: string): Parsed<SettlementInput[]> {
  const settlements: SettlementInput[] = [];
  for (const line of lines(text)) {
    const [name = "", tier = "", ...rest] = line.split("|").map((part) => part.trim());
    const value = /^t?([123])$/i.exec(tier);
    if (!name || !value || rest.length) return { ok: false, error: `Die Zeile „${line.slice(0, 50)}“ passt nicht. Erlaubt ist „Name | 1“, „Name | 2“ oder „Name | 3“ (die Stufe).` };
    settlements.push({ name, tier: Number(value[1]) });
  }
  const error = checkNames(settlements.map((settlement) => settlement.name));
  return error ? { ok: false, error } : { ok: true, value: settlements };
}

/** Platznummer im Settlement: leer heißt unbekannt, sonst 1 bis 999, auch mit Raute ("#23"). */
export function parsePlot(text: string): Parsed<number | null> {
  const value = text.trim().replace(/^#/, "").trim();
  if (!value) return { ok: true, value: null };
  const plot = /^\d{1,3}$/.test(value) ? Number(value) : 0;
  return plot >= 1 ? { ok: true, value: plot } : { ok: false, error: `Die Platznummer muss eine Zahl von 1 bis ${PLOT_MAX} sein.` };
}

/** Ein Item pro Zeile, optional mit Soll: "Decoder | 10". */
export function parseItems(text: string): Parsed<ItemInput[]> {
  const items: ItemInput[] = [];
  for (const line of lines(text)) {
    const [name = "", target, ...rest] = line.split("|").map((part) => part.trim());
    if (!name || rest.length) return { ok: false, error: `Die Zeile „${line.slice(0, 50)}“ passt nicht. Erlaubt ist „Name“ oder „Name | Soll“.` };
    const soll = target === undefined || target === "" ? null : parseAmount(target);
    if (target !== undefined && target !== "" && (soll === null || soll < 1)) return { ok: false, error: `Das Soll bei „${name}“ muss eine Zahl ab 1 sein.` };
    items.push({ name, target: soll });
  }
  const error = checkNames(items.map((item) => item.name));
  return error ? { ok: false, error } : { ok: true, value: items };
}

/** Ein Plan-Eintrag pro Zeile: "10.12. 20:00 | Raid Highlands" (Uhrzeit optional). */
export function parsePlan(text: string, today: string): Parsed<PlanInput[]> {
  const entries: PlanInput[] = [];
  for (const line of lines(text)) {
    const [when = "", ...rest] = line.split("|");
    const what = rest.join("|").trim();
    const match = /^(\d{1,2})\.(\d{1,2})\.?(?:\s+([01]?\d|2[0-3]):([0-5]\d))?$/.exec(when.trim());
    const day = match ? resolveDay(Number(match[1]), Number(match[2]), today) : null;
    if (!match || !day || !what) return { ok: false, error: `Die Zeile „${line.slice(0, 50)}“ passt nicht. Erlaubt ist „10.12. 20:00 | Raid“, die Uhrzeit ist optional.` };
    if (what.length > PLAN_TEXT_MAX_LENGTH) return { ok: false, error: `Ein Eintrag darf höchstens ${PLAN_TEXT_MAX_LENGTH} Zeichen lang sein.` };
    entries.push({ day, time: match[3] === undefined ? "" : `${match[3].padStart(2, "0")}:${match[4]}`, text: what });
  }
  if (entries.length > PLAN_MAX_ENTRIES) return { ok: false, error: `Es sind höchstens ${PLAN_MAX_ENTRIES} Einträge möglich.` };
  return { ok: true, value: entries };
}

/** Eine ganze Zahl von 0 bis 99999, sonst null. */
export function parseAmount(text: string): number | null {
  const value = text.trim();
  if (!/^\d{1,5}$/.test(value)) return null;
  return Number(value);
}
