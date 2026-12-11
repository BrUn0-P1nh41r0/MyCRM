"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { revokeToken, sendMail } from "@/lib/gmail";
import { decrypt } from "@/lib/crypto";
import { accessFor, getConnection, logEmail, syncMailbox } from "@/lib/mail";
import { dealFollowsQuote } from "@/lib/deal-stage";
import { loadQuote } from "@/lib/quote-data";
import { renderQuotePdf } from "@/lib/quote-pdf";
import { createClient } from "@/lib/supabase/server";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function disconnectMail() {
  const supabase = await createClient();
  const conn = await getConnection(supabase);
  await supabase.from("mail_connections").delete().not("id", "is", null);
  if (conn) { try { await revokeToken(decrypt(conn.refresh_token_enc)); } catch {} }
  redirect("/settings?mail=disconnected");
}

export async function syncNow() {
  const r = await syncMailbox(await createClient());
  redirect("error" in r ? `/settings?mail=${r.error}` : `/settings?synced=${r.imported}${r.more ? "&more=1" : ""}`);
}

export async function createTemplate(f: FormData) {
  const [name, subject, body] = [text(f, "name"), text(f, "subject"), text(f, "body")];
  const channel = f.get("channel") === "whatsapp" ? "whatsapp" : "email";
  if (name && body && (channel === "whatsapp" || subject)) {
    await (await createClient()).from("email_templates").insert({ name, body, channel, subject: channel === "email" ? subject : null });
  } else redirect("/settings?error=1");
  revalidatePath("/settings");
}

export async function deleteTemplate(id: string) {
  await (await createClient()).from("email_templates").delete().eq("id", id);
  revalidatePath("/settings");
}

async function contactIdFor(supabase: Awaited<ReturnType<typeof createClient>>, email: string) {
  const { data } = await supabase.from("contacts").select("id").ilike("email", email).limit(1).maybeSingle();
  return data?.id ?? null;
}

export async function sendQuoteEmail(id: string, f: FormData) {
  const supabase = await createClient();
  const to = text(f, "to"), subject = text(f, "subject"), body = text(f, "body");
  const back = (q: string) => redirect(`/quotes/${id}?${q}`);
  if (!EMAIL.test(to) || !subject || !body) back("mail=invalid");
  const [conn, q] = await Promise.all([getConnection(supabase), loadQuote(supabase, id)]);
  if (!conn || !q) back("mail=notConnected");
  let sentId: string;
  try {
    const access = await accessFor(conn!);
    const pdf = await renderQuotePdf(q!.pdf);
    const name = `${q!.pdf.language === "en" ? "Quote" : "Orcamento"}-${q!.pdf.number.replace("/", "-")}.pdf`;
    sentId = await sendMail(access, { to, subject, body, pdf: { name, bytes: pdf } });
  } catch { return back("mail=failed"); }
  const contactId = q!.contactId ?? (await contactIdFor(supabase, to));
  if (contactId) await logEmail(supabase, conn!.organization_id, contactId, { direction: "out", subject, body, external_id: sentId });
  // Only a draft becomes "sent": re-sending an accepted or rejected quote must not wipe its answer.
  const { data: sent } = await supabase.from("quotes").update({ status: "sent", sent_at: new Date().toISOString(), responded_at: null }).eq("id", id).eq("status", "draft").select("id");
  if (sent?.length) await dealFollowsQuote(supabase, id, "sent");
  revalidatePath(`/quotes/${id}`);
  back("mail=sent");
}

export async function sendContactEmail(contactId: string, f: FormData) {
  const supabase = await createClient();
  const to = text(f, "to"), subject = text(f, "subject"), body = text(f, "body");
  const back = (q: string) => redirect(`/contacts/${contactId}?${q}`);
  if (!EMAIL.test(to) || !subject || !body) back("mail=invalid");
  const conn = await getConnection(supabase);
  if (!conn) back("mail=notConnected");
  let sentId: string;
  try { sentId = await sendMail(await accessFor(conn!), { to, subject, body }); } catch { return back("mail=failed"); }
  await logEmail(supabase, conn!.organization_id, contactId, { direction: "out", subject, body, external_id: sentId });
  back("mail=sent");
}
