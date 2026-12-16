import test from "node:test";
import assert from "node:assert/strict";
import { fmtDate, fmtDateTime } from "./dates.ts";

test("dates are day/month/year, times are 24h Lisbon time", () => {
  assert.equal(fmtDate("2026-12-09"), "09/12/2026");
  assert.equal(fmtDateTime("2026-12-16T16:13:48Z"), "16/12/2026, 16:13");
  assert.equal(fmtDateTime("2026-07-01T23:30:00Z"), "02/07/2026, 00:30");
});
