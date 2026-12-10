import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize } from "./pipeline.ts";

test("summarize splits open and won deals and weights the forecast", () => {
  const s = summarize([
    { stage: "proposal_sent", value_once: 1000, value_monthly: 20 }, // 50%
    { stage: "lead", value_once: 500, value_monthly: 0 }, // 10%
    { stage: "in_production", value_once: 2000, value_monthly: 30 },
    { stage: "lost", value_once: 9999, value_monthly: 99 }, // ignored
  ]);
  assert.equal(s.openCount, 2);
  assert.equal(s.openOnce, 1500);
  assert.equal(s.weightedOnce, 550);
  assert.equal(s.weightedMonthly, 10);
  assert.equal(s.wonOnce, 2000);
  assert.equal(s.wonMonthly, 30);
});
