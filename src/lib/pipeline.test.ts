import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize, stageAfterQuote } from "./pipeline.ts";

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

test("quote status moves the deal", () => {
  assert.equal(stageAfterQuote("sent", "lead"), "proposal_sent");
  assert.equal(stageAfterQuote("sent", "discovery_call"), "proposal_sent");
  assert.equal(stageAfterQuote("sent", "negotiation"), "proposal_sent");
  assert.equal(stageAfterQuote("sent", "won"), null);
  assert.equal(stageAfterQuote("accepted", "proposal_sent"), "won");
  assert.equal(stageAfterQuote("accepted", "lost"), "won");
  assert.equal(stageAfterQuote("accepted", "in_production"), null);
  assert.equal(stageAfterQuote("rejected", "proposal_sent"), "lost");
  assert.equal(stageAfterQuote("rejected", "won"), null); // another quote of the deal was accepted
  assert.equal(stageAfterQuote("draft", "proposal_sent"), "negotiation");
  assert.equal(stageAfterQuote("draft", "won"), "negotiation");
  assert.equal(stageAfterQuote("draft", "lead"), null);
  assert.equal(stageAfterQuote("draft", "delivered"), null);
});
