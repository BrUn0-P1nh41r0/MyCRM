import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeUrl, originOf } from "@/lib/graph";

export async function GET(req: Request) {
  const state = randomBytes(16).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const res = NextResponse.redirect(authorizeUrl(originOf(req), state, createHash("sha256").update(verifier).digest("base64url")));
  res.cookies.set("ms_oauth", JSON.stringify({ state, verifier }), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/api/microsoft" });
  return res;
}
