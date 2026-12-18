import { adminClient } from "./supabase/admin";

// Names of an organization's members. The login service is asked once a minute per organization, not on every 5 s refresh.
// shortcut: per server instance memory, a new member shows up within a minute; move to a table if the team grows.
const cache = new Map<string, { at: number; members: { id: string; label: string }[] }>();
const TTL = 60_000;

export async function teamMembers(org: string) {
  const hit = cache.get(org);
  if (hit && Date.now() - hit.at < TTL) return hit.members;
  const admin = adminClient();
  const { data: ms } = await admin.from("memberships").select("user_id").eq("organization_id", org);
  const { data: ps } = await admin.from("profiles").select("id,full_name").in("id", (ms ?? []).map((m) => m.user_id));
  const names = new Map((ps ?? []).map((p) => [p.id, p.full_name as string | null]));
  const members = await Promise.all((ms ?? []).map(async (m) => ({ id: m.user_id, label: names.get(m.user_id) || (await admin.auth.admin.getUserById(m.user_id)).data.user?.email || m.user_id })));
  cache.set(org, { at: Date.now(), members });
  return members;
}
