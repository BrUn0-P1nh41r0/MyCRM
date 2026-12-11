import { authed, bad, json, projectFields, readBody } from "@/lib/api";

export async function GET(req: Request) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { data } = await c.admin.from("projects").select("id,name,description,company_id,deal_id,created_at,project_tasks(status)").eq("organization_id", c.org).order("created_at", { ascending: false });
  return json({ projects: (data ?? []).map(({ project_tasks, ...p }) => ({ ...p, tasks: project_tasks.length, open_tasks: project_tasks.filter((k) => k.status !== "done").length })) });
}

export async function POST(req: Request) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const b = await readBody(req);
  const f = b && projectFields(b);
  if (!f || !f.name) return bad();
  const { data, error } = await c.admin.from("projects").insert({ ...f, organization_id: c.org }).select("*").single();
  return error ? bad() : json({ project: data }, 201);
}
