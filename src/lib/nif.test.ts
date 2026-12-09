import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanNif, isValidNif } from "./nif.ts";

test("valid NIFs", () => {
  assert.ok(isValidNif("999999990")); // generic "consumidor final" NIF
  assert.ok(isValidNif("123456789"));
});
test("invalid NIFs", () => {
  assert.ok(!isValidNif("123456788")); // wrong check digit
  assert.ok(!isValidNif("12345"));
  assert.ok(!isValidNif("12345678a"));
});
test("cleanNif strips PT prefix, spaces and dashes", () => {
  assert.equal(cleanNif("PT 123-456 789"), "123456789");
  assert.equal(cleanNif("  "), null);
});
