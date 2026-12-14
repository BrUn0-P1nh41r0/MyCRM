import { notFound } from "next/navigation";
import { getLocale, getT } from "@/i18n";
import { allRows } from "@/lib/paged";
import { canDelete } from "@/lib/role";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createProjectTask, deleteProject } from "../actions";
import { AutoRefresh } from "../../auto-refresh";
import { ProjectBoard, TaskForm, type Member, type PTask } from "../board";
import { Submit } from "@/app/(app)/submit";
import { Modal } from "../../modal";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const t = await getT();
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("id,organization_id,name,internal").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: { user } } = await supabase.auth.getUser();
  const [tasks, mayDelete] = await Promise.all([
    allRows<PTask>((a, b) => supabase.from("project_tasks").select("id,title,description,status,priority,due_date,assignee_id,project_subtasks(id,title,done,created_at),project_comments(id,body,created_by,created_at)").eq("project_id", id).order("position").order("id").range(a, b)),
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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{p.name}{p.internal && <span className="ml-3 rounded-md bg-zinc-800 px-2 py-0.5 align-middle text-xs font-normal text-zinc-300">{t.internal}</span>}</h1>
        <Modal button={`+ ${t.addTask}`} title={t.addTask} closeLabel={t.cancel} className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover">
          <TaskForm action={createProjectTask.bind(null, id)} members={members} t={tr} submit={t.addTask} />
        </Modal>
      </div>
      {error && <p role="alert" className="text-red-600">{t.projectError}</p>}
      <ProjectBoard projectId={id} tasks={tasks} members={members} t={tr} locale={locale} mayDelete={mayDelete} userId={user?.id ?? ""} />
      {mayDelete && <form action={deleteProject.bind(null, id)}><Submit className="rounded border border-red-600 px-3 py-2 text-red-600">{t.deleteProject}</Submit></form>}
    </div>
  );
}
