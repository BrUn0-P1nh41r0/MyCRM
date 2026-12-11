export const STAGES = ["lead", "contacted", "discovery_call", "proposal_sent", "negotiation", "won", "in_production", "delivered", "lost"] as const;
export type Stage = (typeof STAGES)[number];

// Chance a deal in this stage closes as won; used only for the weighted forecast.
// shortcut: fixed guesses, make them editable once there is real win-rate data.
const WIN_CHANCE: Record<Stage, number> = {
  lead: 0.1, contacted: 0.2, discovery_call: 0.3, proposal_sent: 0.5, negotiation: 0.7,
  won: 1, lost: 0, in_production: 1, delivered: 1,
};

const OPEN: Stage[] = ["lead", "contacted", "discovery_call", "proposal_sent", "negotiation"];
// Tailwind needs the full class names written out here.
export const STAGE_DOT: Record<Stage, string> = {
  lead: "bg-zinc-400", contacted: "bg-sky-400", discovery_call: "bg-violet-400", proposal_sent: "bg-amber-400", negotiation: "bg-orange-400",
  won: "bg-green-400", in_production: "bg-teal-400", delivered: "bg-emerald-300", lost: "bg-red-400",
};

export const WON_STAGES: Stage[] = ["won", "in_production", "delivered"];

export type DealValue = { stage: Stage; value_once: number; value_monthly: number };

export function summarize(deals: DealValue[]) {
  const sum = (list: DealValue[], f: (d: DealValue) => number) => list.reduce((s, d) => s + f(d), 0);
  const open = deals.filter((d) => OPEN.includes(d.stage));
  const won = deals.filter((d) => WON_STAGES.includes(d.stage));
  return {
    openCount: open.length,
    openOnce: sum(open, (d) => d.value_once),
    openMonthly: sum(open, (d) => d.value_monthly),
    weightedOnce: sum(open, (d) => d.value_once * WIN_CHANCE[d.stage]),
    weightedMonthly: sum(open, (d) => d.value_monthly * WIN_CHANCE[d.stage]),
    wonOnce: sum(won, (d) => d.value_once),
    wonMonthly: sum(won, (d) => d.value_monthly),
  };
}
