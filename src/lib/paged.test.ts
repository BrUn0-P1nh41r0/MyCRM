import assert from "node:assert/strict";
import test from "node:test";
import { allRows } from "./paged.ts";

const fake = (n: number) => async (from: number, to: number) => ({ data: Array.from({ length: n }, (_, i) => i).slice(from, to + 1), error: null });

test("reads every page, including an exact multiple of the page size", async () => {
  assert.equal((await allRows(fake(2500))).length, 2500);
  assert.equal((await allRows(fake(2000))).length, 2000);
  assert.equal((await allRows(fake(0))).length, 0);
});

test("an error stops the read", async () => {
  await assert.rejects(allRows(async () => ({ data: null, error: { message: "boom" } })), /boom/);
});
