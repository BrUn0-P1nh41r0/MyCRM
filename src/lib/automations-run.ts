import type { SupabaseClient } from "@supabase/supabase-js";
import { enterTasks, staleTasks, type Automation, type AutoDeal } from "./automations";
import { todayLisbon } from "./calendar";

const COLS = "id,trigger,stage,days,title";
const DEAL_COLS = "id,title,stage,stage_changed_at,contact_id";

// Called after a deal changes stage. A failed automation must never block the stage change, so errors are swallowed.
export async function runEnter(supabase: SupabaseClient, dealId: string) {
  const [{ data: d }, { data: a }] = await Promise.all([
    supabase.from("deals").select(DEAL_COLS).eq("id", dealId).single(),
    supabase.from("automations").select(COLS).eq("trigger", "enter"),
  ]);
  const rows = d && a ? enterTasks(a as Automation[], d as AutoDeal, todayLisbon()) : [];
  if (rows.length) await supabase.from("tasks").upsert(rows, { onConflict: "organization_id,auto_key", ignoreDuplicates: true });
}

// shortcut: there is no background job (Hobby cron is daily and needs a service key), so stale deals are checked
// whenever the home or tasks page opens. Move to a daily cron if you want tasks created while the app is closed.
export async function runStale(supabase: SupabaseClient) {
  const { data: a } = await supabase.from("automations").select(COLS).eq("trigger", "stale");
  if (!a?.length) return;
  const { data: deals } = await supabase.from("deals").select(DEAL_COLS).in("stage", a.map((x) => x.stage));
  const rows = staleTasks(a as Automation[], (deals ?? []) as AutoDeal[], todayLisbon());
  if (rows.length) await supabase.from("tasks").upsert(rows, { onConflict: "organization_id,auto_key", ignoreDuplicates: true });
}
