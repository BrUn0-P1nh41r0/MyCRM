import { authed, bad, isUuid, json, notFound, readBody, text } from "@/lib/api";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const { data: t } = await c.admin.from("project_tasks").select("id").eq("id", id).eq("organization_id", c.org).maybeSingle();
  if (!t) return notFound();
  const title = text((await readBody(req))?.title, 300);
  if (!title) return bad();
  const { data, error } = await c.admin.from("project_subtasks").insert({ task_id: id, title, organization_id: c.org }).select("*").single();
  return error ? bad() : json({ subtask: data }, 201);
}
