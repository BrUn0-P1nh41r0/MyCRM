import { authed, bad, isUuid, json, notFound, readBody, text } from "@/lib/api";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const { data: t } = await c.admin.from("project_tasks").select("id").eq("id", id).eq("organization_id", c.org).maybeSingle();
  if (!t) return notFound();
  const body = text((await readBody(req))?.body, 5000);
  if (!body) return bad();
  const { data, error } = await c.admin.from("project_comments").insert({ task_id: id, body, organization_id: c.org, created_by: c.user }).select("*").single();
  return error ? bad() : json({ comment: data }, 201);
}
