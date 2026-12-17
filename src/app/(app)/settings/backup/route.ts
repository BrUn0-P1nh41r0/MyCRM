import type { SupabaseClient } from "@supabase/supabase-js";
import { todayLisbon } from "@/lib/calendar";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";

// Everything a restore needs, except logins, the mailbox token and the quote number counter (not readable by users; a restore sets it from the highest quote number). Order keys make paging stable.
const TABLES: Record<string, string[]> = {
  organizations: ["id"], companies: ["id"], contacts: ["id"], tags: ["id"], contact_tags: ["contact_id", "tag_id"], interactions: ["id"],
  deals: ["id"], tasks: ["id"], task_subtasks: ["id"], task_comments: ["id"], projects: ["id"], project_tasks: ["id"], project_subtasks: ["id"], project_comments: ["id"], project_task_activity: ["id"], quotes: ["id"], quote_items: ["id"], email_templates: ["id"], automations: ["id"],
};

// Supabase returns at most 1000 rows per request, so read page by page.
async function readAll(supabase: SupabaseClient, table: string) {
  const rows: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    let q = supabase.from(table).select("*");
    for (const col of TABLES[table]) q = q.order(col);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return rows;
  }
}

export async function GET() {
  const supabase = await createClient();
  if (!(await canDelete(supabase))) return new Response("Only the owner can download a backup.", { status: 403 });
  try {
    const names = Object.keys(TABLES);
    const tables = Object.fromEntries(await Promise.all(names.map(async (t) => [t, await readAll(supabase, t)] as const)));
    return new Response(JSON.stringify({ exported_at: new Date().toISOString(), tables }), {
      headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="mycrm-backup-${todayLisbon()}.json"`, "Cache-Control": "no-store" },
    });
  } catch { return new Response("Backup failed. Try again.", { status: 500 }); }
}
