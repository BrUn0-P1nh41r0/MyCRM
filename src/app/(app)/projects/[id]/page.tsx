import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getT } from "@/i18n";
import { allRows } from "@/lib/paged";
import { canDelete } from "@/lib/role";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createProjectTask, deleteProject, updateProject } from "../actions";
import { AutoRefresh } from "../../auto-refresh";
import { ProjectBoard, TaskForm, type Member, type PTask } from "../board";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const t = await getT();
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("id,organization_id,name,description,company_id,deal_id,internal").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: { user } } = await supabase.auth.getUser();
  const [tasks, companies, deals, mayDelete] = await Promise.all([
    allRows<PTask>((a, b) => supabase.from("project_tasks").select("id,title,description,status,priority,due_date,assignee_id,project_subtasks(id,title,done,created_at),project_comments(id,body,created_by,created_at)").eq("project_id", id).order("position").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("deals").select("id,title").order("title").order("id").range(a, b)),
    canDelete(supabase),
  ]);
  // Staff can't read other members' rows, so team names come from the server-side admin client, limited to this project's organization.
  let members: Member[] = [];
  if (adminConfigured()) {
    const admin = adminClient();
    const { data: ms } = await admin.from("memberships").select("user_id").eq("organization_id", p.organization_id);
    members = await Promise.all((ms ?? []).map(async (m) => ({ id: m.user_id, label: (await admin.auth.admin.getUserById(m.user_id)).data.user?.email ?? m.user_id })));
  }
  const tr = t as unknown as Record<string, string>;
  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh />
      <div><Link href="/projects" className="text-sm text-zinc-500 hover:underline">← {t.backToProjects}</Link></div>
      <h1 className="text-2xl font-semibold">{p.name}{p.internal && <span className="ml-3 rounded-md bg-zinc-800 px-2 py-0.5 align-middle text-xs font-normal text-zinc-300">{t.internal}</span>}</h1>
      {error && <p role="alert" className="text-red-600">{t.projectError}</p>}
      <details className="rounded-xl border border-zinc-800 p-3">
        <summary className="cursor-pointer font-semibold">{t.addTask}</summary>
        <div className="mt-3"><TaskForm action={createProjectTask.bind(null, id)} members={members} t={tr} submit={t.addTask} /></div>
      </details>
      <ProjectBoard projectId={id} tasks={tasks} members={members} t={tr} locale={locale} mayDelete={mayDelete} userId={user?.id ?? ""} />
      <details className="rounded-xl border border-zinc-800 p-3">
        <summary className="cursor-pointer font-semibold">{t.editTask}</summary>
        <form action={updateProject.bind(null, id)} className="mt-3 grid grid-cols-2 gap-2">
          <input name="name" required defaultValue={p.name} aria-label={t.projectName} className={`${input} col-span-2`} />
          <textarea name="description" rows={3} defaultValue={p.description ?? ""} placeholder={t.description} aria-label={t.description} className={`${input} col-span-2`} />
          <select name="company_id" defaultValue={p.company_id ?? ""} aria-label={t.company} className={input}><option value="">{t.company}: {t.none}</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select name="deal_id" defaultValue={p.deal_id ?? ""} aria-label={t.deal} className={input}><option value="">{t.deal}: {t.none}</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
          <label className="col-span-2 flex items-center gap-2 text-sm text-zinc-400"><input type="checkbox" name="internal" defaultChecked={p.internal} className="size-4 accent-[#5560e8]" />{t.internalProject}</label>
          <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.save}</Submit>
        </form>
      </details>
      {mayDelete && <form action={deleteProject.bind(null, id)}><Submit className="rounded border border-red-600 px-3 py-2 text-red-600">{t.deleteProject}</Submit></form>}
    </div>
  );
}
