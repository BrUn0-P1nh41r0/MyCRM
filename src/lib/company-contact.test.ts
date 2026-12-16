import test from "node:test";
import assert from "node:assert/strict";
import { pairRefused } from "./company-contact.ts";

const db = (contact: { company_id: string | null } | null) =>
  ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: contact }) }) }) }) }) as never;
const pair = { company_id: "A", contact_id: "p" };

test("company/contact pairs", async () => {
  assert.equal(await pairRefused(db({ company_id: "A" }), pair), false);
  assert.equal(await pairRefused(db({ company_id: null }), pair), false);
  assert.equal(await pairRefused(db({ company_id: "B" }), pair), true);
  assert.equal(await pairRefused(db(null), pair), true);
  assert.equal(await pairRefused(db({ company_id: "B" }), { company_id: null, contact_id: "p" }), false);
  assert.equal(await pairRefused(db({ company_id: "B" }), { company_id: "A", contact_id: null }), false);
  assert.equal(await pairRefused(db({ company_id: "B" }), pair, pair), false, "old mismatch, untouched");
  assert.equal(await pairRefused(db({ company_id: "B" }), pair, { company_id: "B", contact_id: "p" }), true, "changed into a mismatch");
});
