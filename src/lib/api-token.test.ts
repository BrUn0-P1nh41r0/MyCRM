import { test } from "node:test";
import assert from "node:assert/strict";
import { hashToken, newToken } from "./api-token.ts";

test("tokens are long, unique and hashed deterministically", () => {
  const a = newToken(), b = newToken();
  assert.match(a, /^mcrm_[A-Za-z0-9_-]{43}$/);
  assert.notEqual(a, b);
  assert.equal(hashToken(a), hashToken(a));
  assert.notEqual(hashToken(a), hashToken(b));
  assert.match(hashToken(a), /^[0-9a-f]{64}$/);
});
