import { WON_STAGES, summarize, type Stage } from "./pipeline.ts";

export type ReportDeal = { stage: Stage; value_once: number; value_monthly: number; created_at: string; closed_at: string | null; lost_reason: string | null };

const day = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date(iso));
const DAY = 864e5;

// shortcut: MRR counts every won deal's monthly value forever; there is no cancellation date yet, so churn is not tracked.
export function buildReport(deals: ReportDeal[], quoteStatuses: string[], now: Date = new Date()) {
  const won = deals.filter((d) => WON_STAGES.includes(d.stage));
  const wonDated = won.filter((d) => d.closed_at);
  const mrr = won.reduce((s, d) => s + d.value_monthly, 0);
  const month = day(now.toISOString()).slice(0, 7);

  // Win rate over the last 90 days: wins vs losses that closed in that window.
  const since = now.getTime() - 90 * DAY;
  const recent = deals.filter((d) => d.closed_at && new Date(d.closed_at).getTime() >= since);
  const recentWon = recent.filter((d) => WON_STAGES.includes(d.stage)).length;
  const recentClosed = recent.filter((d) => WON_STAGES.includes(d.stage) || d.stage === "lost").length;

  const cycle = wonDated.map((d) => (new Date(d.closed_at!).getTime() - new Date(d.created_at).getTime()) / DAY);

  // Last 6 months, oldest first: one-off value and new monthly value of deals won in each.
  const [y, m] = month.split("-").map(Number);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 - (5 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  }).map((key) => {
    const inMonth = wonDated.filter((d) => day(d.closed_at!).slice(0, 7) === key);
    return { key, once: inMonth.reduce((s, d) => s + d.value_once, 0), monthly: inMonth.reduce((s, d) => s + d.value_monthly, 0), count: inMonth.length };
  });

  const reasons = new Map<string, number>();
  for (const d of deals) if (d.stage === "lost" && d.lost_reason) {
    const k = d.lost_reason.trim().toLowerCase();
    reasons.set(k, (reasons.get(k) ?? 0) + 1);
  }

  const q = (s: string) => quoteStatuses.filter((x) => x === s).length;
  return {
    mrr, arr: mrr * 12, pipeline: summarize(deals),
    wonThisMonth: months[5], months,
    winRate: recentClosed ? recentWon / recentClosed : null, recentWon, recentClosed,
    avgDeal: won.length ? won.reduce((s, d) => s + d.value_once, 0) / won.length : null,
    avgCycleDays: cycle.length ? cycle.reduce((a, b) => a + b, 0) / cycle.length : null,
    byStage: (["lead", "contacted", "discovery_call", "proposal_sent", "negotiation", "won", "in_production", "delivered", "lost"] as Stage[]).map((stage) => ({ stage, count: deals.filter((d) => d.stage === stage).length })),
    lostReasons: [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 5),
    quotes: { sent: q("sent"), accepted: q("accepted"), rejected: q("rejected"), acceptance: q("accepted") + q("rejected") ? q("accepted") / (q("accepted") + q("rejected")) : null },
  };
}
