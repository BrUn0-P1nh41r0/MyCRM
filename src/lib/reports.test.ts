import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReport, type ReportDeal } from "./reports.ts";

const now = new Date("2026-12-15T12:00:00Z");
const d = (o: Partial<ReportDeal>): ReportDeal => ({ stage: "lead", value_once: 0, value_monthly: 0, created_at: "2026-11-01T00:00:00Z", closed_at: null, lost_reason: null, ...o });

test("MRR sums monthly value of every won stage; open and lost deals are excluded", () => {
  const r = buildReport([d({ stage: "won", value_monthly: 20 }), d({ stage: "in_production", value_monthly: 30 }), d({ stage: "delivered", value_monthly: 10 }),
    d({ stage: "negotiation", value_monthly: 99 }), d({ stage: "lost", value_monthly: 99, lost_reason: "x" })], []);
  assert.equal(r.mrr, 60);
  assert.equal(r.arr, 720);
});

test("win rate, sales cycle, monthly buckets and lost reasons", () => {
  const r = buildReport([
    d({ stage: "in_production", value_once: 1000, value_monthly: 10, created_at: "2026-11-25T00:00:00Z", closed_at: "2026-12-05T10:00:00Z" }), // 10 days, this month
    d({ stage: "won", value_once: 500, created_at: "2026-10-01T00:00:00Z", closed_at: "2026-10-21T10:00:00Z" }),                              // 20 days, Oct
    d({ stage: "lost", lost_reason: " Preço ", closed_at: "2026-12-01T00:00:00Z" }),
    d({ stage: "lost", lost_reason: "preço", closed_at: "2026-11-20T00:00:00Z" }),
    d({ stage: "lost", lost_reason: "sem resposta", closed_at: "2026-06-01T00:00:00Z" }), // older than 90 days: not in win rate
  ], ["sent", "accepted", "accepted", "rejected"], now);
  assert.equal(r.recentWon, 2); assert.equal(r.recentClosed, 4); assert.equal(r.winRate, 0.5);
  assert.equal(Math.round(r.avgCycleDays!), 15);
  assert.deepEqual(r.wonThisMonth, { key: "2026-12", once: 1000, monthly: 10, count: 1 });
  assert.equal(r.months.find((m) => m.key === "2026-10")!.once, 500);
  assert.deepEqual(r.lostReasons, [["preço", 2], ["sem resposta", 1]]);
  assert.equal(r.avgDeal, 750);
  assert.equal(r.quotes.acceptance, 2 / 3);
});

test("empty data gives nulls, not NaN", () => {
  const r = buildReport([], [], now);
  assert.equal(r.winRate, null); assert.equal(r.avgDeal, null); assert.equal(r.avgCycleDays, null); assert.equal(r.quotes.acceptance, null);
  assert.equal(r.months.length, 6);
});
