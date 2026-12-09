// Alle Tage sind ISO-Strings (JJJJ-MM-TT) in deutscher Zeit, damit der Tag nicht an der UTC-Grenze kippt.
const ZONE = "Europe/Berlin";
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

const parts = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

export function berlinToday(now = new Date()): string {
  const value = Object.fromEntries(parts.formatToParts(now).map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

export function addDays(day: string, days: number): string {
  return new Date(new Date(`${day}T00:00:00Z`).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** "Mi 10.12." */
export function formatDay(day: string): string {
  return `${WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]} ${day.slice(8, 10)}.${day.slice(5, 7)}.`;
}

/** Tag und Monat ohne Jahr zu einem ISO-Tag: das Jahr von today, bei einem Datum weit in der Vergangenheit das nächste. Null bei ungültigem Datum. */
export function resolveDay(dayOfMonth: number, month: number, today: string): string | null {
  const year = Number(today.slice(0, 4));
  for (const candidateYear of [year, year + 1]) {
    const day = `${candidateYear}-${String(month).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`;
    const real = new Date(`${day}T00:00:00Z`);
    if (Number.isNaN(real.getTime()) || real.getUTCMonth() + 1 !== month || real.getUTCDate() !== dayOfMonth) return null;
    if (day >= addDays(today, -30)) return day;
  }
  return null;
}
