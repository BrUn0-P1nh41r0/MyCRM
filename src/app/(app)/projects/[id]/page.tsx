import { notFound } from "next/navigation";
import { getT } from "@/i18n";
import { allRows } from "@/lib/paged";
import { canDelete } from "@/lib/role";
import { adminConfigured } from "@/lib/supabase/admin";
import { teamMembers } from "@/lib/team";
import { createClient } from "@/lib/supabase/server";
import { createProjectTask } from "../actions";
import { AutoRefresh } from "../../auto-refresh";
import { ProjectBoard, TaskForm, type Member, type PTask } from "../board";
import { RememberProject } from "../remember-project";
import { Modal } from "../../modal";

// The newest of each is enough for the pop-up; older ones stay in the database.
const COMMENTS_SHOWN = 100, ACTIVITY_SHOWN = 50;

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const t = await getT();
  const supabase = await createClient();
  const { data: p } = await supabase.from("projects").select("id,organization_id,name,internal").eq("id", id).maybeSingle();
  if (!p) notFound();
  const { data: { user } } = await supabase.auth.getUser();
  const [rows, mayDelete] = await Promise.all([
    allRows((a, b) => supabase.from("project_tasks").select("id,title,description,status,priority,start_date,due_date,assignee_id,tags,project_subtasks(id,title,done,created_at),project_comments(id,body,created_by,created_at),project_task_activity(id,field,value,created_by,created_at)").eq("project_id", id).order("position").order("id").order("created_at", { ascending: false, referencedTable: "project_comments" }).limit(COMMENTS_SHOWN, { referencedTable: "project_comments" }).order("created_at", { ascending: false, referencedTable: "project_task_activity" }).limit(ACTIVITY_SHOWN, { referencedTable: "project_task_activity" }).range(a, b)),
    canDelete(supabase),
  ]);
  const tasks = rows.map((k) => ({ ...k, tags: ((k.tags ?? []) as string[]).join(", ") })) as unknown as PTask[];
  // Staff can't read other members' rows, so team names come from the server-side admin client, limited to this project's organization.
  let members: Member[] = [];
  if (adminConfigured()) members = await teamMembers(p.organization_id);
  const tr = t as unknown as Record<string, string>;
  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh />
      <RememberProject id={id} />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{p.name}{p.internal && <span className="ml-3 rounded-md bg-zinc-800 px-2 py-0.5 align-middle text-xs font-normal text-zinc-200">{t.internal}</span>}</h1>
        <Modal errors={{ "*": t.projectError }} button={`+ ${t.addTask}`} title={t.addTask} closeLabel={t.cancel} className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover">
          <TaskForm action={createProjectTask.bind(null, id)} members={members} t={tr} submit={t.addTask} />
        </Modal>
      </div>
      {error && <p role="alert" className="text-red-600">{t.projectError}</p>}
      <ProjectBoard projectId={id} projectName={p.name} tasks={tasks} members={members} t={tr} mayDelete={mayDelete} userId={user?.id ?? ""} />
    </div>
  );
}
