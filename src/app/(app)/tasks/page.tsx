import Link from "next/link";
import { getT } from "@/i18n";
import { todayLisbon } from "@/lib/calendar";
import { runStale } from "@/lib/automations-run";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { AutoRefresh } from "../auto-refresh";
import { createTask } from "../actions";
import { TaskRow, type TaskItem } from "./task-row";
import { allRows } from "@/lib/paged";
import { clientOf, ofClient, type Party } from "@/lib/clients";
import { ClientSidebar } from "../client-sidebar";
import { ContactDeal } from "../company-contact";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const KINDS = ["task", "call", "meeting", "email"] as const;

export default async function Tasks({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const { client } = await searchParams;
  const t = await getT();
  const tr = t as unknown as Record<string, string>;
  const supabase = await createClient();
  await runStale(supabase).catch(() => {});
  const [mayDelete, data, contacts, deals] = await Promise.all([
    canDelete(supabase),
    allRows((a, b) => supabase.from("tasks").select("id,title,kind,due_date,due_time,done_at,contacts(id,full_name,companies(id,name)),deals(id,title,companies(id,name),contacts(id,full_name))").order("due_date").order("due_time", { nullsFirst: true }).order("id").range(a, b)),
    allRows((a, b) => supabase.from("contacts").select("id,full_name").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("deals").select("id,title,contact_id").order("title").order("id").range(a, b)),
  ]);
  // A task belongs to its deal's client; without a deal (or a deal without a client), to its contact's.
  const all = data.map((k) => ({
    id: k.id, title: k.title, kind: k.kind, due_date: k.due_date, due_time: k.due_time, done: !!k.done_at,
    contact: k.contacts as unknown as TaskItem["contact"], deal: k.deals as unknown as TaskItem["deal"],
    client: clientOf(k.deals as unknown as Party) ?? clientOf({ companies: (k.contacts as unknown as Party | null)?.companies, contacts: k.contacts as unknown as Party["contacts"] }),
  }));
  const items = ofClient(all, client);
  const today = todayLisbon();
  const open = items.filter((k) => !k.done);
  const groups = [
    { key: "overdue", rows: open.filter((k) => k.due_date < today), overdue: true },
    { key: "today", rows: open.filter((k) => k.due_date === today) },
    { key: "upcoming", rows: open.filter((k) => k.due_date > today) },
    { key: "completed", rows: items.filter((k) => k.done).slice(-20) },
  ];

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <ClientSidebar path="/tasks" current={client} labels={t} items={all.map((k) => ({ client: k.client, open: !k.done }))} />
      <div className="flex min-w-0 flex-1 flex-col gap-6">
      <AutoRefresh />
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t.tasks}</h1>
        <Link href="/my-tasks" className="text-sm text-zinc-400 hover:text-white">{t.myTasks} →</Link>
      </div>
      <form action={createTask} className="grid grid-cols-2 gap-2">
        <h2 className="col-span-2 font-semibold">{t.newTask}</h2>
        <input name="title" required placeholder={t.taskTitle} className={`${input} col-span-2`} />
        <select name="kind" aria-label={t.task} className={input}>{KINDS.map((k) => <option key={k} value={k}>{tr[k]}</option>)}</select>
        <div className="col-span-2 flex gap-2 sm:col-span-1">
          <input name="due_date" type="date" required defaultValue={today} aria-label={t.dueDate} className={`${input} flex-1`} />
          <input name="due_time" type="time" aria-label={t.dueTime} className={input} />
        </div>
        <ContactDeal contacts={contacts} deals={deals} labels={{ contact: t.contact, deal: t.deal, none: t.none }} className={input} />
        <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.create}</Submit>
      </form>
      {groups.filter((g) => g.rows.length).map((g) => (
        <section key={g.key}>
          <h2 className={`font-semibold ${g.overdue ? "text-red-600" : ""}`}>{tr[g.key]} ({g.rows.length})</h2>
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {g.rows.map((k) => <TaskRow key={k.id} task={k} t={tr} overdue={g.overdue} mayDelete={mayDelete} />)}
          </ul>
        </section>
      ))}
      {!items.length && <p className="text-zinc-500">{t.noResults}</p>}
      </div>
    </div>
  );
}
