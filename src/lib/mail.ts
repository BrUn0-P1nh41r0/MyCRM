import { decrypt, encrypt } from "@/lib/crypto";
import { deltaPage, initialDeltaUrl, mapMessages, refreshAccess } from "@/lib/graph";
import { createClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createClient>>;

export const getConnection = async (supabase: Db) => (await supabase.from("mail_connections").select("*").maybeSingle()).data;
type Conn = NonNullable<Awaited<ReturnType<typeof getConnection>>>;

// Microsoft rotates the refresh token on every use, so the new one must be saved each time.
export async function accessFor(supabase: Db, conn: Conn) {
  const t = await refreshAccess(decrypt(conn.refresh_token_enc));
  await supabase.from("mail_connections").update({ refresh_token_enc: encrypt(t.refresh_token) }).eq("id", conn.id);
  return t.access_token;
}

export async function logEmail(supabase: Db, orgId: string, contactId: string, e: { direction: "in" | "out"; subject: string; body: string; external_id: string }) {
  await supabase.from("interactions").upsert(
    { organization_id: orgId, contact_id: contactId, kind: "email", ...e, body: e.body.slice(0, 500) },
    { onConflict: "organization_id,contact_id,external_id", ignoreDuplicates: true },
  );
}

// On-demand sync of Inbox and Sent Items via delta queries. Capped per call so it fits a serverless time limit; press again for more.
export async function syncMailbox(supabase: Db, maxPages = 4) {
  const conn = await getConnection(supabase);
  if (!conn) return { error: "notConnected" as const };
  let access: string;
  try { access = await accessFor(supabase, conn); } catch { return { error: "reconnect" as const }; }
  const { data: cs } = await supabase.from("contacts").select("id,email").not("email", "is", null);
  const contacts = new Map((cs ?? []).map((c) => [c.email!.toLowerCase(), c.id]));
  const since = new Date(Date.now() - 30 * 864e5).toISOString(); // shortcut: first sync only looks back 30 days
  let imported = 0, more = false;
  const links: { inbox_link?: string; sent_link?: string } = {};
  try {
    for (const [folder, col, dir] of [["inbox", "inbox_link", "in"], ["sentitems", "sent_link", "out"]] as const) {
      let link = conn[col] ?? initialDeltaUrl(folder, since);
      for (let i = 0; i < maxPages; i++) {
        const page = await deltaPage(access, link);
        const rows = mapMessages(page.value, dir, contacts).map((r) => ({ ...r, organization_id: conn.organization_id }));
        if (rows.length) {
          const { data } = await supabase.from("interactions").upsert(rows, { onConflict: "organization_id,contact_id,external_id", ignoreDuplicates: true }).select("id");
          imported += data?.length ?? 0;
        }
        if (page["@odata.nextLink"]) { link = page["@odata.nextLink"]; if (i === maxPages - 1) more = true; continue; }
        link = page["@odata.deltaLink"] ?? link;
        break;
      }
      links[col] = link;
    }
  } finally {
    await supabase.from("mail_connections").update({ ...links, last_synced_at: new Date().toISOString() }).eq("id", conn.id);
  }
  return { imported, more };
}
