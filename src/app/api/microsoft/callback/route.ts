import { NextResponse } from "next/server";
import { encrypt } from "@/lib/crypto";
import { exchangeCode, getProfile, originOf } from "@/lib/graph";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = originOf(req);
  const fail = (e: string) => NextResponse.redirect(`${origin}/settings?mail=${e}`);
  const raw = req.headers.get("cookie")?.split("; ").find((c) => c.startsWith("ms_oauth="))?.slice(9);
  let saved: { state: string; verifier: string } | null = null;
  try { saved = raw ? JSON.parse(decodeURIComponent(raw)) : null; } catch { /* treated as missing */ }
  const code = url.searchParams.get("code");
  if (!saved || !code || url.searchParams.get("state") !== saved.state) return fail("error");
  try {
    const t = await exchangeCode(origin, code, saved.verifier);
    const email = await getProfile(t.access_token);
    const supabase = await createClient();
    const { error } = await supabase.from("mail_connections").upsert(
      { email, refresh_token_enc: encrypt(t.refresh_token), inbox_link: null, sent_link: null, connected_at: new Date().toISOString() },
      { onConflict: "user_id,provider" },
    );
    if (error) return fail("error");
  } catch { return fail("error"); }
  const res = NextResponse.redirect(`${origin}/settings?mail=connected`);
  res.cookies.set("ms_oauth", "", { maxAge: 0, path: "/api/microsoft" });
  return res;
}
