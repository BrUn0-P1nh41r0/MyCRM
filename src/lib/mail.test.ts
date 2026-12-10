import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { decrypt, encrypt } from "./crypto.ts";
import { mapMessages } from "./graph.ts";
import { renderTemplate } from "./template.ts";

const k = randomBytes(32).toString("base64");

test("token round-trips, differs each time, and tampering or a wrong key fails", () => {
  const t = encrypt("refresh-token-123", k);
  assert.equal(decrypt(t, k), "refresh-token-123");
  assert.notEqual(t, encrypt("refresh-token-123", k));
  assert.throws(() => decrypt(t.slice(0, -2) + "AA", k));
  assert.throws(() => decrypt(t, randomBytes(32).toString("base64")));
  assert.throws(() => encrypt("x", "short"));
});

test("template fills known placeholders, blanks null ones, keeps unknown visible", () => {
  assert.equal(renderTemplate("Olá {{ name }}, {{company}} {{typo}}", { name: "Ana", company: null }), "Olá Ana,  {{typo}}");
});

test("mapMessages keeps only contact mail, matches case-insensitively, skips drafts and removed", () => {
  const contacts = new Map([["ana@x.pt", "c1"], ["rui@x.pt", "c2"]]);
  const rows = mapMessages([
    { id: "1", subject: "Olá", bodyPreview: "preview", from: { emailAddress: { address: "Ana@X.pt" } }, receivedDateTime: "2026-12-01T10:00:00Z", webLink: "w" },
    { id: "2", from: { emailAddress: { address: "stranger@y.com" } } },
    { id: "3", from: { emailAddress: { address: "ana@x.pt" } }, isDraft: true },
    { id: "4", "@removed": { reason: "deleted" } },
  ], "in", contacts);
  assert.deepEqual(rows.map((r) => [r.external_id, r.contact_id, r.direction, r.body]), [["1", "c1", "in", "preview"]]);
  const out = mapMessages([{ id: "5", subject: "Proposta", toRecipients: [{ emailAddress: { address: "ana@x.pt" } }], ccRecipients: [{ emailAddress: { address: "rui@x.pt" } }], sentDateTime: "2026-12-02T09:00:00Z" }], "out", contacts);
  assert.deepEqual(out.map((r) => [r.contact_id, r.body]), [["c1", "Proposta"], ["c2", "Proposta"]]);
});
