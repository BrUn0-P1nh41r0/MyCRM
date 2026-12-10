import { test } from "node:test";
import assert from "node:assert/strict";
import { parseContactsCsv, toContactsCsv } from "./csv.ts";

test("parses ';' delimited CSV with BOM, quotes and accents", () => {
  const rows = parseContactsCsv('﻿Full_Name;Email;Company\n"João ""Zé"" Gonçalves";joao@x.pt;"Açores; Lda"\n');
  assert.deepEqual(rows[0].full_name, 'João "Zé" Gonçalves');
  assert.equal(rows[0].company, "Açores; Lda");
});
test("parses ',' delimited CSV", () => {
  assert.equal(parseContactsCsv("full_name,email\nAna,a@x.pt\n")[0].email, "a@x.pt");
});
test("export has BOM and neutralises formulas", () => {
  const out = toContactsCsv([{ full_name: "=HYPERLINK(1)", email: "a@x.pt" }]);
  assert.ok(out.startsWith("﻿"));
  assert.ok(out.includes("'=HYPERLINK(1)"));
});
test("export then import keeps phone numbers that start with +", () => {
  const rows = [{ full_name: "Ana", email: "a@x.pt", phone: "+351 912 345 678" }];
  assert.equal(parseContactsCsv(toContactsCsv(rows))[0].phone, "+351 912 345 678");
  assert.equal(parseContactsCsv("full_name;phone\nBea;'hello\n")[0].phone, "'hello"); // only the export's apostrophe is removed
});
