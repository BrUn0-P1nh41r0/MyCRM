import { authed, bad, isUuid, json, notFound, projectFields, readBody } from "@/lib/api";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const { data } = await c.admin.from("projects")
    .select("*,project_tasks(id,title,description,status,priority,start_date,due_date,assignee_id,tags,created_at,project_subtasks(id,title,done),project_comments(id,body,created_by,created_at))")
    .eq("id", id).eq("organization_id", c.org).maybeSingle();
  if (!data) return notFound();
  const { project_tasks, ...project } = data;
  return json({ project, tasks: project_tasks });
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const b = await readBody(req);
  const f = b && projectFields(b);
  if (!f || !Object.keys(f).length) return bad();
  if (f.internal) f.company_id = null; // same rule as the app: an internal project has no client company
  const { data, error } = await c.admin.from("projects").update(f).eq("id", id).eq("organization_id", c.org).select("*").maybeSingle();
  if (error) return bad();
  return data ? json({ project: data }) : notFound();
}
