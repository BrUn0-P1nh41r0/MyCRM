import { NextResponse } from "next/server";
import { encrypt } from "@/lib/crypto";
import { exchangeCode, getProfile, originOf } from "@/lib/gmail";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = originOf(req);
  const fail = (e: string) => NextResponse.redirect(`${origin}/settings?mail=${e}`);
  const raw = req.headers.get("cookie")?.split("; ").find((c) => c.startsWith("g_oauth="))?.slice(8);
  let saved: { state: string; verifier: string } | null = null;
  try { saved = raw ? JSON.parse(decodeURIComponent(raw)) : null; } catch { /* treated as missing */ }
  const code = url.searchParams.get("code");
  if (!saved || !code || url.searchParams.get("state") !== saved.state) return fail("error");
  try {
    const t = await exchangeCode(origin, code, saved.verifier);
    if (!t.refresh_token) return fail("error"); // Google only returns one on a fresh consent
    const email = (await getProfile(t.access_token)).emailAddress;
    const supabase = await createClient();
    const { error } = await supabase.from("mail_connections").upsert(
      { email, refresh_token_enc: encrypt(t.refresh_token), history_id: null, connected_at: new Date().toISOString() },
      { onConflict: "user_id,provider" },
    );
    if (error) return fail("error");
  } catch { return fail("error"); }
  const res = NextResponse.redirect(`${origin}/settings?mail=connected`);
  res.cookies.set("g_oauth", "", { maxAge: 0, path: "/api/google" });
  return res;
}
