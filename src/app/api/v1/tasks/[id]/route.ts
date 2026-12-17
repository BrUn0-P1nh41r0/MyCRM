import { authed, bad, isUuid, json, notFound, readBody, taskFields } from "@/lib/api";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const b = await readBody(req);
  const f = b && taskFields(b);
  if (!f || !Object.keys(f).length) return bad();
  const { data, error } = await c.admin.from("project_tasks").update({ ...f, api_editor: c.user }).eq("id", id).eq("organization_id", c.org).select("*").maybeSingle();
  return error ? bad() : data ? json({ task: data }) : notFound();
}
