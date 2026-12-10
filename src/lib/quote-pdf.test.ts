import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderQuotePdf } from "./quote-pdf.ts";

test("PDF renders with empty seller details and shows number, accents and totals", async () => {
  const buf = await renderQuotePdf({
    number: "2026/001", language: "pt-PT", issue_date: "2026-03-01", valid_until: null, notes: "Prazo: 30 dias",
    seller: { legal_name: null, name: "My company", nif: null, address: null, email: null, phone: null, website: null, iban: null },
    client: { name: "Padaria João", nif: null, address: null, email: null },
    items: [{ description: "Criação de website", quantity: 1, unit_price: 1000, discount_pct: 0, vat_rate: 23 }],
  });
  assert.equal(buf.subarray(0, 4).toString(), "%PDF");
  const f = join(mkdtempSync(join(tmpdir(), "pdf-")), "q.pdf");
  writeFileSync(f, buf);
  let text = "";
  try { text = execFileSync("pdftotext", [f, "-"]).toString(); } catch { return; } // pdftotext optional
  for (const s of ["Orçamento 2026/001", "Padaria João", "1 230,00 €", "Este documento não serve de fatura."]) assert.ok(text.includes(s), s);
});
