import { authed, isUuid, json, notFound } from "@/lib/api";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const { data } = await c.admin.from("projects")
    .select("*,project_tasks(id,title,description,status,priority,due_date,assignee_id,created_at,project_subtasks(id,title,done),project_comments(id,body,created_by,created_at))")
    .eq("id", id).eq("organization_id", c.org).maybeSingle();
  if (!data) return notFound();
  const { project_tasks, ...project } = data;
  return json({ project, tasks: project_tasks });
}
