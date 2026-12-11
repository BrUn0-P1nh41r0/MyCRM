import { authed, json } from "@/lib/api";

export async function GET(req: Request) {
  const c = await authed(req);
  if (!c) return json({ error: "unauthorized" }, 401);
  const { data: ms } = await c.admin.from("memberships").select("user_id,role").eq("organization_id", c.org);
  const members = await Promise.all((ms ?? []).map(async (m) => ({ id: m.user_id, role: m.role, email: (await c.admin.auth.admin.getUserById(m.user_id)).data.user?.email ?? null })));
  return json({ members });
}
