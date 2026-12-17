import { hashToken, tokenExpiry } from "./api-token";
import { PRIORITIES, STATUSES, splitTags } from "./projects";
import { adminClient, adminConfigured } from "./supabase/admin";

// Token auth for /api/v1. Every query below runs with the service key (no RLS), so each one is scoped to the token's organization by hand.
export const json = (data: unknown, status = 200) => Response.json(data, { status });
export const bad = (error = "invalid") => json({ error }, 400);
export const notFound = () => json({ error: "not_found" }, 404);

export async function authed(req: Request) {
  const token = /^Bearer (\S+)$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!token || !adminConfigured()) return null;
  const admin = adminClient();
  const { data } = await admin.from("api_tokens").select("id,organization_id,user_id,created_at").eq("token_hash", hashToken(token)).maybeSingle();
  if (!data || tokenExpiry(data.created_at) <= new Date()) return null;
  void admin.from("api_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id).then(() => {});
  return { admin, org: data.organization_id as string, user: data.user_id as string };
}
export type Ctx = NonNullable<Awaited<ReturnType<typeof authed>>>;

export const readBody = async (req: Request): Promise<Record<string, unknown> | null> => {
  try { const b = await req.json(); return b && typeof b === "object" && !Array.isArray(b) ? b : null; } catch { return null; }
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v: unknown, max: number) => (typeof v === "string" && v.trim().length > 0 && v.length <= max ? v.trim() : undefined);
const nullable = (v: unknown, ok: (x: unknown) => unknown) => (v === null ? null : ok(v));

// Picks and checks the task fields that were sent. Returns null if any sent field is invalid. Missing fields stay missing (so PATCH changes only what was sent).
export function taskFields(b: Record<string, unknown>): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  const rules: Record<string, (v: unknown) => unknown> = {
    title: (v) => str(v, 300),
    description: (v) => nullable(v, (x) => str(x, 20000)),
    status: (v) => (STATUSES as readonly unknown[]).includes(v) ? v : undefined,
    priority: (v) => (PRIORITIES as readonly unknown[]).includes(v) ? v : undefined,
    start_date: (v) => nullable(v, (x) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x)) ? x : undefined)),
    due_date: (v) => nullable(v, (x) => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !isNaN(Date.parse(x)) ? x : undefined)),
    tags: (v) => (Array.isArray(v) && v.length <= 20 && v.every((x) => typeof x === "string" && x.trim().length > 0 && x.length <= 40 && !x.includes(",")) ? splitTags(v.join(",")) : undefined),
    assignee_id: (v) => nullable(v, (x) => (typeof x === "string" && UUID.test(x) ? x : undefined)),
  };
  for (const [k, rule] of Object.entries(rules)) {
    if (!(k in b)) continue;
    const v = rule(b[k]);
    if (v === undefined) return null;
    out[k] = v;
  }
  return out;
}
export const projectFields = (b: Record<string, unknown>): Record<string, unknown> | null => {
  const out: Record<string, unknown> = {};
  const rules: Record<string, (v: unknown) => unknown> = {
    name: (v) => str(v, 200),
    description: (v) => nullable(v, (x) => str(x, 20000)),
    company_id: (v) => nullable(v, (x) => (typeof x === "string" && UUID.test(x) ? x : undefined)),
    deal_id: (v) => nullable(v, (x) => (typeof x === "string" && UUID.test(x) ? x : undefined)),
    internal: (v) => (typeof v === "boolean" ? v : undefined),
  };
  for (const [k, rule] of Object.entries(rules)) {
    if (!(k in b)) continue;
    const v = rule(b[k]);
    if (v === undefined) return null;
    out[k] = v;
  }
  return out.internal && out.company_id ? null : out; // internal projects have no client company
};
export const text = str;
export const isUuid = (v: string) => UUID.test(v);
