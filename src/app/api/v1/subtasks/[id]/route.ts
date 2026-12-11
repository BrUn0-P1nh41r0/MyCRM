import { authed, bad, isUuid, json, notFound, readBody, text } from "@/lib/api";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const b = await readBody(req);
  const f: Record<string, unknown> = {};
  if (b && "done" in b) { if (typeof b.done !== "boolean") return bad(); f.done = b.done; }
  if (b && "title" in b) { const t = text(b.title, 300); if (!t) return bad(); f.title = t; }
  if (!Object.keys(f).length) return bad();
  const { data, error } = await c.admin.from("project_subtasks").update(f).eq("id", id).eq("organization_id", c.org).select("*").maybeSingle();
  return error ? bad() : data ? json({ subtask: data }) : notFound();
}
