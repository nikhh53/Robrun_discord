export const NAME_MAX_LENGTH = 40;
export const LIST_MAX_ENTRIES = 25;

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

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

/** Ein Settlement pro Zeile. */
export function parseSettlements(text: string): Parsed<string[]> {
  const names = lines(text);
  const error = checkNames(names);
  return error ? { ok: false, error } : { ok: true, value: names };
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

/** Eine ganze Zahl von 0 bis 99999, sonst null. */
export function parseAmount(text: string): number | null {
  const value = text.trim();
  if (!/^\d{1,5}$/.test(value)) return null;
  return Number(value);
}
