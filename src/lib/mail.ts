import { decrypt } from "@/lib/crypto";
import { fetchMetadata, getProfile, historySince, listIds, mapMessages, NotFound, refreshAccess } from "@/lib/gmail";
import { createClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/paged";

type Db = Awaited<ReturnType<typeof createClient>>;

export const getConnection = async (supabase: Db) => (await supabase.from("mail_connections").select("*").maybeSingle()).data;
type Conn = NonNullable<Awaited<ReturnType<typeof getConnection>>>;

export const accessFor = (conn: Conn) => refreshAccess(decrypt(conn.refresh_token_enc));

export async function logEmail(supabase: Db, orgId: string, contactId: string, e: { direction: "in" | "out"; subject: string; body: string; external_id: string }) {
  await supabase.from("interactions").upsert(
    { organization_id: orgId, contact_id: contactId, kind: "email", ...e, body: e.body.slice(0, 500) },
    { onConflict: "organization_id,contact_id,external_id", ignoreDuplicates: true },
  );
}

const INITIAL_CAP = 150; // shortcut: first sync imports at most the 150 newest contact-related emails of the last 30 days

// On-demand sync using Gmail's history cursor. The first run searches only for mail involving your contacts (not the whole mailbox).
export async function syncMailbox(supabase: Db) {
  const conn = await getConnection(supabase);
  if (!conn) return { error: "notConnected" as const };
  let access: string;
  try { access = await accessFor(conn); } catch { return { error: "reconnect" as const }; }
  const cs = await allRows((a, b) => supabase.from("contacts").select("id,email").not("email", "is", null).order("id").range(a, b));
  const contacts = new Map(cs.map((c) => [c.email!.toLowerCase(), c.id]));

  let ids: string[] = [], cursor: string | null = conn.history_id, more = false;
  try {
    if (cursor) {
      try { ({ ids, cursor, more } = await historySince(access, cursor, 5)); } catch (e) { if (!(e instanceof NotFound)) throw e; cursor = null; } // cursor too old: start over
    }
    if (!cursor) {
      cursor = (await getProfile(access)).historyId; // taken before listing so nothing arriving meanwhile is missed
      const emails = [...contacts.keys()], found = new Set<string>();
      for (let i = 0; i < emails.length && found.size < INITIAL_CAP; i += 15) {
        const who = emails.slice(i, i + 15).flatMap((e) => [`from:${e}`, `to:${e}`, `cc:${e}`]).join(" OR ");
        (await listIds(access, `newer_than:30d (${who})`, 2)).forEach((id) => found.add(id));
      }
      ids = [...found].slice(0, INITIAL_CAP);
    }
  } catch { return { error: "failed" as const }; }

  const rows = mapMessages(await fetchMetadata(access, ids), contacts).map((r) => ({ ...r, organization_id: conn.organization_id }));
  let imported = 0;
  if (rows.length) {
    const { data } = await supabase.from("interactions").upsert(rows, { onConflict: "organization_id,contact_id,external_id", ignoreDuplicates: true }).select("id");
    imported = data?.length ?? 0;
  }
  await supabase.from("mail_connections").update({ history_id: cursor, last_synced_at: new Date().toISOString() }).eq("id", conn.id);
  return { imported, more };
}
