import assert from "node:assert/strict";
import { test } from "node:test";
import { clientList, clientOf, ofClient } from "./clients.ts";

const acme = { id: "1", name: "Acme" }, ana = { id: "2", full_name: "Ana" };

test("a deal belongs to its company, else to its contact, else to nobody", () => {
  assert.deepEqual(clientOf({ companies: acme, contacts: ana }), { key: "company:1", name: "Acme" });
  assert.deepEqual(clientOf({ companies: null, contacts: [ana] }), { key: "contact:2", name: "Ana" });
  assert.deepEqual(clientOf({ contacts: { ...ana, companies: acme } }), { key: "company:1", name: "Acme" });
  assert.equal(clientOf({ companies: null, contacts: null }), null);
  assert.equal(clientOf(null), null);
});

test("the client list counts open items and keeps clients with none open", () => {
  const items = [
    { client: clientOf({ contacts: ana }), open: false },
    { client: clientOf({ companies: acme }), open: true },
    { client: clientOf({ companies: acme }), open: true },
    { client: null, open: true },
  ];
  assert.deepEqual(clientList(items), { total: 3, none: 1, clients: [{ key: "company:1", name: "Acme", count: 2 }, { key: "contact:2", name: "Ana", count: 0 }] });
  assert.equal(clientList(items.slice(0, 3)).none, null);
  assert.equal(ofClient(items, undefined).length, 4);
  assert.equal(ofClient(items, "company:1").length, 2);
  assert.equal(ofClient(items, "none").length, 1);
  assert.equal(ofClient(items, "company:unknown").length, 0);
});
