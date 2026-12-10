import Papa from "papaparse";

export const CONTACT_COLUMNS = ["full_name", "email", "phone", "job_title", "company", "source"] as const;
export type ContactRow = Record<(typeof CONTACT_COLUMNS)[number], string>;

// Portuguese Excel exports are usually ';'-separated with a BOM, so detect the delimiter.
export function parseContactsCsv(text: string): ContactRow[] {
  const { data } = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: true,
    delimitersToGuess: [",", ";", "\t"],
    transformHeader: (h) => h.trim().toLowerCase(),
  });
  // Undo the apostrophe export adds before = + - @ (see toContactsCsv), so a phone like +351... survives export then import.
  const unquote = (v: string) => v.replace(/^'(?=[=+\-@])/, "");
  return data.map((r) => Object.fromEntries(CONTACT_COLUMNS.map((c) => [c, unquote((r[c] ?? "").trim())])) as ContactRow);
}

// A leading = + - @ makes Excel run the cell as a formula, so neutralise it.
const safe = (v: string) => (/^[=+\-@]/.test(v) ? `'${v}` : v);

export function toContactsCsv(rows: Partial<ContactRow>[]): string {
  const csv = Papa.unparse(
    { fields: [...CONTACT_COLUMNS], data: rows.map((r) => CONTACT_COLUMNS.map((c) => safe(r[c] ?? ""))) },
    { delimiter: ";" },
  );
  return "﻿" + csv; // BOM so accents open correctly in Excel
}
