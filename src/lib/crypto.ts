import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// AES-256-GCM for the mailbox refresh token. The key (32 bytes, base64) lives only in an env var.
const key = (k = process.env.TOKEN_ENCRYPTION_KEY) => {
  const b = Buffer.from(k ?? "", "base64");
  if (b.length !== 32) throw new Error("TOKEN_ENCRYPTION_KEY must be 32 bytes, base64-encoded");
  return b;
};

export function encrypt(plain: string, k?: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(k), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv, c.getAuthTag(), ct].map((p) => (typeof p === "string" ? p : p.toString("base64url"))).join(".");
}

export function decrypt(token: string, k?: string) {
  const [v, iv, tag, ct] = token.split(".");
  if (v !== "v1" || !iv || !tag || !ct) throw new Error("bad token format");
  const d = createDecipheriv("aes-256-gcm", key(k), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
}
