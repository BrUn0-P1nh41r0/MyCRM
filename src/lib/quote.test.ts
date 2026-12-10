import { test } from "node:test";
import assert from "node:assert/strict";
import { eur, quoteTotals } from "./quote.ts";

test("totals apply discount, group VAT per rate and round to cents", () => {
  const t = quoteTotals([
    { quantity: 1, unit_price: 1000, discount_pct: 10, vat_rate: 23 },
    { quantity: 3, unit_price: 50.1, discount_pct: 0, vat_rate: 6 },
  ]);
  assert.equal(t.net, 90000 + 15030);
  assert.deepEqual(t.vat, [{ rate: 23, base: 90000, amount: 20700 }, { rate: 6, base: 15030, amount: 902 }]);
  assert.equal(t.total, 105030 + 20700 + 902);
});

test("eur formats without non-breaking spaces", () => {
  assert.equal(eur(126632, "pt-PT"), "1 266,32 €");
  assert.equal(eur(126632, "en"), "1,266.32 €");
  assert.equal(eur(5, "pt-PT"), "0,05 €");
});
