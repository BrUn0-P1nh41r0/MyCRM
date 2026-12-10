import { test } from "node:test";
import assert from "node:assert/strict";
import { monthGrid, parseMonth, shiftMonth } from "./calendar.ts";

test("December 2026 starts on a Tuesday and spans 5 Monday-first weeks", () => {
  const g = monthGrid(2026, 12);
  assert.equal(g.length, 5);
  assert.equal(g[0][0], "2026-11-30");
  assert.equal(g[0][1], "2026-12-01");
  assert.equal(g[4][6], "2027-01-03");
});
test("a month starting on Monday has no leading spill-over; leap February fits 4 weeks", () => {
  assert.equal(monthGrid(2027, 2)[0][0], "2027-02-01");
  assert.equal(monthGrid(2027, 2).length, 4);
  assert.equal(monthGrid(2028, 2).flat().includes("2028-02-29"), true);
});
test("shiftMonth wraps years", () => {
  assert.deepEqual(shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth(2026, 1, -1), { year: 2025, month: 12 });
});
test("parseMonth rejects junk and falls back", () => {
  assert.deepEqual(parseMonth("2026-13", "2026-12-10"), { year: 2026, month: 12 });
  assert.deepEqual(parseMonth("nope", "2026-12-10"), { year: 2026, month: 12 });
  assert.deepEqual(parseMonth("2027-03", "2026-12-10"), { year: 2027, month: 3 });
});
