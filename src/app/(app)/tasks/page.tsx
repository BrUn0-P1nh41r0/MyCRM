import Link from "next/link";
import { getT } from "@/i18n";
import { todayLisbon } from "@/lib/calendar";
import { runStale } from "@/lib/automations-run";
import { canDelete } from "@/lib/role";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { AutoRefresh } from "../auto-refresh";
import { createTask } from "../actions";
import { TaskBoard, type STask } from "./board";
import { allRows } from "@/lib/paged";
import { KINDS } from "@/lib/projects";
import { clientOf, ofClient, type Party } from "@/lib/clients";
import { ClientSidebar } from "../client-sidebar";
import { ContactDeal } from "../company-contact";
import { Modal } from "../modal";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const DONE_SHOWN = 30;

export default async function Tasks({ searchParams }: { searchParams: Promise<{ client?: string; error?: string }> }) {
  const { client, error } = await searchParams;
  const t = await getT();
  const tr = t as unknown as Record<string, string>;
  const supabase = await createClient();
  await runStale(supabase).catch(() => {});
  const [{ data: auth }, mayDelete, data, contacts, deals] = await Promise.all([
    supabase.auth.getClaims(),
    canDelete(supabase),
    allRows((a, b) => supabase.from("tasks").select("id,title,kind,due_date,due_time,done_at,status,priority,notes,deal_id,contact_id,contacts(id,full_name,companies(id,name)),deals(id,title,companies(id,name),contacts(id,full_name,companies(id,name))),task_subtasks(id,title,done,created_at),task_comments(id,body,created_by,created_at)").order("due_date").order("due_time", { nullsFirst: true }).order("id").range(a, b)),
    allRows((a, b) => supabase.from("contacts").select("id,full_name").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("deals").select("id,title,contact_id").order("title").order("id").range(a, b)),
  ]);
  // Names for comment authors. Staff can't read other members' rows, so they come from the server-side admin client, limited to this user's organization.
  let members: { id: string; label: string }[] = [];
  if (adminConfigured() && data.some((k) => k.task_comments?.length)) {
    const { data: org } = await supabase.rpc("current_org_id");
    const admin = adminClient();
    const { data: ms } = org ? await admin.from("memberships").select("user_id").eq("organization_id", org) : { data: null };
    members = await Promise.all((ms ?? []).map(async (m) => ({ id: m.user_id, label: (await admin.auth.admin.getUserById(m.user_id)).data.user?.email ?? m.user_id })));
  }
  // A task belongs to its deal's client; without a deal (or a deal without a client), to its contact's.
  const all = data.map((k) => {
    const deal = k.deals as unknown as ({ title: string } & Party) | null;
    const contact = k.contacts as unknown as { id: string; full_name: string; companies: Party["companies"] } | null;
    return {
      id: k.id, title: k.title, description: k.notes, status: k.status, priority: k.priority ?? "medium", assignee_id: null,
      kind: k.kind, due_date: k.due_date, due_time: k.due_time?.slice(0, 5) ?? null, deal_id: k.deal_id, contact_id: k.contact_id,
      deal: deal?.title ?? null, contact: contact?.full_name ?? null,
      project_subtasks: k.task_subtasks, project_comments: k.task_comments,
      done_at: k.done_at as string | null,
      client: clientOf(deal) ?? clientOf(contact && { companies: contact.companies, contacts: contact }),
    };
  });
  const items = ofClient(all, client);
  const open = items.filter((k) => k.status !== "done");
  const done = items.filter((k) => k.status === "done").sort((a, b) => (b.done_at ?? "").localeCompare(a.done_at ?? "")).slice(0, DONE_SHOWN);
  const today = todayLisbon();

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <ClientSidebar path="/tasks" current={client} labels={t} items={all.map((k) => ({ client: k.client, open: k.status !== "done" }))} />
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <AutoRefresh />
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{t.tasks}</h1>
          <Link href="/my-tasks" className="text-sm text-zinc-400 hover:text-white">{t.myTasks} →</Link>
          <span className="flex-1" />
          <Modal button={`+ ${t.addTask}`} title={t.newTask} closeLabel={t.cancel} className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover">
            <form action={createTask} className="grid grid-cols-2 gap-2">
              <input name="title" required placeholder={t.taskTitle} aria-label={t.taskTitle} className={`${input} col-span-2`} />
              <select name="kind" aria-label={t.kindLabel} className={`${input} col-span-2`}>{KINDS.map((k) => <option key={k} value={k}>{tr[k]}</option>)}</select>
              <input name="due_date" type="date" required defaultValue={today} aria-label={t.dueDate} className={`${input} min-w-0`} />
              <input name="due_time" type="time" aria-label={t.dueTime} className={`${input} min-w-0`} />
              <ContactDeal contacts={contacts} deals={deals} labels={{ contact: t.contact, deal: t.deal, none: t.none }} className={`${input} col-span-2 min-w-0`} />
              <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.create}</Submit>
            </form>
          </Modal>
        </div>
        {error && <p role="alert" className="text-red-600">{t.projectError}</p>}
        <TaskBoard tasks={[...open, ...done] as unknown as STask[]} deals={deals.map((d) => ({ id: d.id, label: d.title }))} contacts={contacts.map((c) => ({ id: c.id, label: c.full_name }))}
          members={members} t={tr} mayDelete={mayDelete} userId={String(auth?.claims.sub ?? "")} today={today} />
      </div>
    </div>
  );
}
