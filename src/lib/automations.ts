import type { Stage } from "./pipeline.ts";

export type Automation = { id: string; trigger: "enter" | "stale"; stage: Stage; days: number; title: string };
export type AutoDeal = { id: string; title: string; stage: Stage; stage_changed_at: string; contact_id: string | null };
export type AutoTask = { title: string; kind: "task"; due_date: string; deal_id: string; contact_id: string | null; auto_key: string };

const DAY = 864e5;
// Dates are plain YYYY-MM-DD strings (see calendar.ts), so this never shifts across a time zone.
export const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);

const taskFor = (a: Automation, d: AutoDeal, due_date: string): AutoTask => ({
  title: `${a.title}: ${d.title}`, kind: "task", due_date, deal_id: d.id, contact_id: d.contact_id,
  auto_key: `${a.id}:${d.id}:${d.stage_changed_at}`,
});

// Deal just entered `d.stage`: task due `days` days from today.
export const enterTasks = (automations: Automation[], d: AutoDeal, today: string) =>
  automations.filter((a) => a.trigger === "enter" && a.stage === d.stage).map((a) => taskFor(a, d, addDays(today, a.days)));

// Deals that have waited `days` or more in the stage: task due today. The auto_key makes re-running harmless.
export function staleTasks(automations: Automation[], deals: AutoDeal[], today: string) {
  const out: AutoTask[] = [];
  for (const a of automations) {
    if (a.trigger !== "stale") continue;
    for (const d of deals) {
      const since = new Date(d.stage_changed_at).toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });
      if (d.stage === a.stage && (Date.parse(today) - Date.parse(since)) / DAY >= a.days) out.push(taskFor(a, d, today));
    }
  }
  return out;
}
