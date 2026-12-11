import { authed, bad, isUuid, json, notFound, readBody, taskFields } from "@/lib/api";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const { data: p } = await c.admin.from("projects").select("id").eq("id", id).eq("organization_id", c.org).maybeSingle();
  if (!p) return notFound();
  const b = await readBody(req);
  const f = b && taskFields(b);
  if (!f || !f.title) return bad();
  const { data, error } = await c.admin.from("project_tasks").insert({ ...f, project_id: id, organization_id: c.org }).select("*").single();
  return error ? bad() : json({ task: data }, 201);
}
