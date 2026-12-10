// All dates are plain "YYYY-MM-DD" strings so no time-zone conversion can move a task to another day.
// shortcut: "today" is fixed to Europe/Lisbon; make it a per-user setting if the CRM is used elsewhere.
export const todayLisbon = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());

const iso = (d: Date) => d.toISOString().slice(0, 10);

// "2026-12" -> { year, month }; anything invalid falls back to the month of `fallback` (a YYYY-MM-DD date).
export function parseMonth(value: string | undefined, fallback: string) {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value ?? "") ?? /^(\d{4})-(\d{2})/.exec(fallback)!;
  return { year: Number(m[1]), month: Number(m[2]) };
}

export const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, "0")}`;

export function shiftMonth(year: number, month: number, by: number) {
  const d = new Date(Date.UTC(year, month - 1 + by, 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
}

// Weeks (Monday first) covering the month; each week is 7 date strings, including spill-over days.
export function monthGrid(year: number, month: number): string[][] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weeks = Math.ceil((lead + days) / 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => iso(new Date(Date.UTC(year, month - 1, 1 - lead + w * 7 + d)))),
  );
}
