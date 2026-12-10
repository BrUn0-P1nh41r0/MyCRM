import { test } from "node:test";
import assert from "node:assert/strict";
import { whatsappNumber, whatsappUrl } from "./whatsapp.ts";

test("phone numbers are normalised for wa.me", () => {
  assert.equal(whatsappNumber("912 345 678"), "351912345678");
  assert.equal(whatsappNumber("+351 912-345-678"), "351912345678");
  assert.equal(whatsappNumber("00351912345678"), "351912345678");
  assert.equal(whatsappNumber("+44 7700 900123"), "447700900123");
  assert.equal(whatsappNumber("12345"), null);
  assert.equal(whatsappNumber(""), null);
  assert.equal(whatsappNumber(null), null);
});

test("url encodes the message", () => {
  assert.equal(whatsappUrl("351912345678", "Olá & bem-vindo"), "https://wa.me/351912345678?text=Ol%C3%A1%20%26%20bem-vindo");
  assert.equal(whatsappUrl("351912345678", ""), "https://wa.me/351912345678");
});
