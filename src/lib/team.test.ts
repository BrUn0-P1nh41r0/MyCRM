// Runs the real Team and API-token server actions, with Next and Supabase replaced by stubs, to prove the owner checks.
import test from "node:test";
import assert from "node:assert/strict";
import * as nodeModule from "node:module";

// The installed @types/node predates registerHooks.
type Resolve = (spec: string, ctx: unknown, next: (spec: string, ctx: unknown) => unknown) => unknown;
const { registerHooks } = nodeModule as unknown as { registerHooks: (h: { resolve: Resolve }) => void };

type Row = { organization_id?: string; role: string } | null;
const g = globalThis as unknown as { me: Row; target: Row; writes: string[] };
const stubs: Record<string, string> = {
  "next/navigation": `export function redirect(to) { throw new Error("redirect:" + to); }`,
  "next/cache": `export function revalidatePath() {}`,
  "@/lib/supabase/server": `
    const q = { select: () => q, eq: (k, v) => (k === "role" && globalThis.me?.role !== v ? none : q), limit: () => q, maybeSingle: async () => ({ data: globalThis.me }) };
    const none = { limit: () => none, maybeSingle: async () => ({ data: null }) };
    export const createClient = async () => ({ auth: { getUser: async () => ({ data: { user: { id: "me" } } }) }, from: () => q });`,
  "@/lib/supabase/admin": `
    const log = (w) => { globalThis.writes.push(w); };
    const q = (t) => { const c = { select: () => c, eq: () => c, in: () => c, then: (ok) => ok({ data: [], error: null }),
      maybeSingle: async () => ({ data: globalThis.target }),
      insert: () => { log("insert:" + t); return c; }, delete: () => { log("delete:" + t); return c; } }; return c; };
    export const adminConfigured = () => true;
    export const adminClient = () => ({ from: q, auth: { admin: {
      createUser: async () => { log("createUser"); return { data: { user: { id: "new" } }, error: null }; },
      deleteUser: async () => { log("deleteUser"); return {}; } } } });`,
};
registerHooks({
  resolve(spec, ctx, next) {
    if (spec in stubs) return { url: "data:text/javascript," + encodeURIComponent(stubs[spec]), shortCircuit: true };
    if (spec === "@/lib/api-token") return next(new URL("./api-token.ts", import.meta.url).href, ctx);
    return next(spec, ctx);
  },
});
const a = await import(new URL("../app/(app)/settings/staff-actions.ts", import.meta.url).href);

const form = (o: Record<string, string>) => { const f = new FormData(); for (const k in o) f.set(k, o[k]); return f; };
const staff = form({ email: "x@test.invalid", password: "12345678" });
const token = form({ user_id: "u", name: "bot" });
async function run(me: Row, target: Row, call: () => Promise<unknown>) {
  Object.assign(g, { me, target, writes: [] });
  const out = await call().then((v) => v, (e: Error) => e.message);
  return { out, writes: g.writes };
}
const owner = { organization_id: "A", role: "owner" }, member = { organization_id: "A", role: "member" };
const refused = { out: "redirect:/settings?staff=forbidden", writes: [] };

for (const [who, me] of [["staff", member], ["someone with no team", null]] as const) {
  test(`${who} cannot manage the team or tokens`, async () => {
    assert.deepEqual(await run(me, member, () => a.createStaff(staff)), refused);
    assert.deepEqual(await run(me, member, () => a.removeStaff("u")), refused);
    assert.deepEqual(await run(me, member, () => a.createApiToken(null, token)), refused);
    assert.deepEqual(await run(me, member, () => a.revokeApiToken("t")), refused);
  });
}
test("owner cannot remove themselves, an owner, or someone outside their organization", async () => {
  assert.deepEqual(await run(owner, member, () => a.removeStaff("me")), refused);
  assert.deepEqual(await run(owner, owner, () => a.removeStaff("u")), refused);
  assert.deepEqual(await run(owner, null, () => a.removeStaff("u")), refused);
});
test("owner can remove a member", async () => {
  assert.deepEqual(await run(owner, member, () => a.removeStaff("u")), { out: "redirect:/settings?staff=removed", writes: ["deleteUser"] });
});
test("tokens are only issued for a member of the owner's organization", async () => {
  assert.deepEqual(await run(owner, owner, () => a.createApiToken(null, token)), { out: { error: true }, writes: [] });
  assert.deepEqual(await run(owner, null, () => a.createApiToken(null, token)), { out: { error: true }, writes: [] });
  const ok = await run(owner, member, () => a.createApiToken(null, token));
  assert.match((ok.out as { token: string }).token, /^mcrm_/);
  assert.deepEqual(ok.writes, ["insert:api_tokens"]);
});
