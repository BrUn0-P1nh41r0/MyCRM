import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { decrypt, encrypt } from "./crypto.ts";
import { buildMime, mapMessages } from "./gmail.ts";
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

test("mapMessages keeps only contact mail, matches case-insensitively, skips drafts, sets direction from labels", () => {
  const contacts = new Map([["ana@x.pt", "c1"], ["rui@x.pt", "c2"]]);
  const h = (o: Record<string, string>) => ({ headers: Object.entries(o).map(([name, value]) => ({ name, value })) });
  const rows = mapMessages([
    { id: "1", threadId: "t1", labelIds: ["INBOX"], snippet: "it&#39;s a preview", internalDate: "1764583200000", payload: h({ From: "Ana Silva <Ana@X.pt>", Subject: "Olá" }) },
    { id: "2", labelIds: ["INBOX"], payload: h({ From: "stranger@y.com" }) },
    { id: "3", labelIds: ["DRAFT"], payload: h({ From: "ana@x.pt" }) },
    { id: "5", threadId: "t5", labelIds: ["SENT"], snippet: "", payload: h({ To: "ana@x.pt, \"Rui\" <rui@x.pt>", Cc: "ana@x.pt", Subject: "Proposta" }) },
  ], contacts);
  assert.deepEqual(rows.filter((r) => r.external_id === "1").map((r) => [r.contact_id, r.direction, r.body, r.subject, r.link]), [["c1", "in", "it's a preview", "Olá", "https://mail.google.com/mail/u/0/#all/t1"]]);
  assert.deepEqual(rows.filter((r) => r.external_id === "5").map((r) => [r.contact_id, r.direction, r.body]), [["c1", "out", "Proposta"], ["c2", "out", "Proposta"]]);
  assert.equal(rows.length, 3);
});

test("MIME encodes UTF-8 subject and body, attaches the PDF and strips header injection", () => {
  const mime = buildMime({ to: "a@x.pt\r\nBcc: evil@y.com", subject: "Orçamento 2026/001", body: "Olá,\nSegue.", pdf: { name: "o.pdf", bytes: Buffer.from("%PDF-1.4 test") } });
  assert.ok(!/^Bcc:/m.test(mime));
  assert.ok(mime.includes("Subject: =?UTF-8?B?" + Buffer.from("Orçamento 2026/001").toString("base64") + "?="));
  assert.ok(mime.includes('filename="o.pdf"') && mime.includes(Buffer.from("%PDF-1.4 test").toString("base64")));
  assert.ok(mime.includes(Buffer.from("Olá,\nSegue.").toString("base64")));
  assert.ok(!buildMime({ to: "a@x.pt", subject: "Hi", body: "x" }).includes("multipart"));
});
