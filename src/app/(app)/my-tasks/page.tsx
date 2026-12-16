import Link from "next/link";
import { getT } from "@/i18n";
import { todayLisbon } from "@/lib/calendar";
import { fmtDate } from "@/lib/dates";
import { allRows } from "@/lib/paged";
import { PRIORITY_DOT, type Priority } from "@/lib/projects";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { AutoRefresh } from "../auto-refresh";
import { TaskRow, type TaskItem } from "../tasks/task-row";

// Open project tasks assigned to you, plus the overdue follow-ups (those have no assignee: they belong to the whole team).
export default async function MyTasks() {
  const [t, supabase] = await Promise.all([getT(), createClient()]);
  const { data: auth } = await supabase.auth.getClaims();
  const me = String(auth?.claims.sub ?? "");
  const today = todayLisbon();
  const [mayDelete, mine, late] = await Promise.all([
    canDelete(supabase),
    allRows((a, b) => supabase.from("project_tasks").select("id,title,priority,due_date,projects(id,name)").eq("assignee_id", me).neq("status", "done").order("due_date", { nullsFirst: false }).order("id").range(a, b)),
    allRows((a, b) => supabase.from("tasks").select("id,title,kind,due_date,due_time,contacts(id,full_name),deals(id,title)").is("done_at", null).lt("due_date", today).order("due_date").order("id").range(a, b)),
  ]);
  const tr = t as unknown as Record<string, string>;
  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh />
      <h1 className="text-2xl font-semibold">{t.myTasks}</h1>
      <section>
        <h2 className="mb-2 font-semibold">{t.assignedToMe} ({mine.length})</h2>
        {mine.length ? (
          <ul className="flex flex-col gap-1.5">
            {mine.map((k) => {
              const p = k.projects as unknown as { id: string; name: string };
              return (
                <li key={k.id}>
                  <Link href={`/projects/${p.id}`} className="flex items-start gap-2 rounded-lg border border-zinc-800 bg-zinc-900/50 px-3 py-2 text-sm hover:border-zinc-600">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${PRIORITY_DOT[k.priority as Priority]}`} title={tr[`pr_${k.priority}`]} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium [overflow-wrap:anywhere]">{k.title}</span>
                      <span className="text-xs text-zinc-500">{p.name}{k.due_date && <> · <span className={k.due_date < today ? "text-red-600" : ""}>{fmtDate(k.due_date)}</span></>}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-zinc-500">{t.nothingAssigned}</p>}
      </section>
      <section>
        <h2 className="mb-1 font-semibold">{t.overdueFollowUps} ({late.length})</h2>
        {late.length ? (
          <ul className="divide-y divide-zinc-800">
            {late.map((k) => (
              <TaskRow key={k.id} t={tr} overdue mayDelete={mayDelete}
                task={{ id: k.id, title: k.title, kind: k.kind, due_date: k.due_date, due_time: k.due_time, done: false, contact: k.contacts as unknown as TaskItem["contact"], deal: k.deals as unknown as TaskItem["deal"] }} />
            ))}
          </ul>
        ) : <p className="text-sm text-zinc-500">{t.noResults}</p>}
      </section>
    </div>
  );
}
