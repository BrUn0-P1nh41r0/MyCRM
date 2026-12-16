"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { dealFollowsQuote } from "@/lib/deal-stage";
import { pairRefused } from "@/lib/company-contact";
import { createClient } from "@/lib/supabase/server";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;
// "1.500,50" and "1500.50" both parse; anything else is NaN so the DB check is never fed garbage.
const num = (f: FormData, k: string, fallback: number) => {
  const raw = String(f.get(k) ?? "").trim().replace(/\s/g, "");
  if (!raw) return fallback;
  return Number(raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw);
};
const lang = (f: FormData) => (f.get("language") === "en" ? "en" : "pt-PT");

export async function createQuote(f: FormData) {
  const supabase = await createClient();
  const deal_id = text(f, "deal_id");
  let contact_id = text(f, "contact_id");
  let company_id = text(f, "company_id");
  const deal = deal_id ? (await supabase.from("deals").select("title,value_once,contact_id,company_id").eq("id", deal_id).maybeSingle()).data : null;
  if (deal) { contact_id ??= deal.contact_id; company_id ??= deal.company_id; }
  if (deal) { // one quote per deal: open the existing one instead of making a second
    const { data: have } = await supabase.from("quotes").select("id").eq("deal_id", deal_id!).maybeSingle();
    if (have) redirect(`/quotes/${have.id}`);
  }
  if (!company_id) redirect(deal ? `/deals/${deal_id}?error=company` : "/quotes?error=company"); // a quote belongs to a company
  if (!deal && await pairRefused(supabase, { company_id, contact_id })) redirect("/quotes?error=mismatch"); // a deal's own pair was checked on the deal
  const { data, error } = await supabase.from("quotes")
    .insert({ deal_id: deal ? deal_id : null, contact_id, company_id, language: lang(f), valid_until: text(f, "valid_until") })
    .select("id").single();
  if (error) redirect(`/quotes?error=1`);
  if (deal && Number(deal.value_once) > 0) {
    await supabase.from("quote_items").insert({ quote_id: data.id, description: deal.title, unit_price: deal.value_once });
  }
  redirect(`/quotes/${data.id}`);
}

export async function updateQuote(id: string, f: FormData) {
  if (!text(f, "company_id")) redirect(`/quotes/${id}?error=company`);
  const supabase = await createClient();
  const { data: stored } = await supabase.from("quotes").select("company_id,contact_id").eq("id", id).maybeSingle();
  if (await pairRefused(supabase, { company_id: text(f, "company_id"), contact_id: text(f, "contact_id") }, stored)) redirect(`/quotes/${id}?error=mismatch`);
  const { error } = await supabase.from("quotes").update({
    language: lang(f), valid_until: text(f, "valid_until"), issue_date: text(f, "issue_date") ?? undefined,
    contact_id: text(f, "contact_id"), company_id: text(f, "company_id"), notes: text(f, "notes"),
  }).eq("id", id);
  redirect(`/quotes/${id}${error ? "?error=1" : ""}`);
}

export async function addItem(id: string, f: FormData) {
  const supabase = await createClient();
  const description = text(f, "description");
  const row = { quantity: num(f, "quantity", 1), unit_price: num(f, "unit_price", 0), discount_pct: num(f, "discount_pct", 0), vat_rate: num(f, "vat_rate", 23) };
  if (!description || Object.values(row).some(Number.isNaN)) redirect(`/quotes/${id}?error=1`);
  const { count } = await supabase.from("quote_items").select("id", { count: "exact", head: true }).eq("quote_id", id);
  const { error } = await supabase.from("quote_items").insert({ ...row, quote_id: id, description, position: count ?? 0 });
  redirect(`/quotes/${id}${error ? "?error=1" : ""}`);
}

export async function deleteItem(id: string, itemId: string) {
  await (await createClient()).from("quote_items").delete().eq("id", itemId).eq("quote_id", id);
  revalidatePath(`/quotes/${id}`);
}

const STATUS = ["draft", "sent", "accepted", "rejected"];
export async function setQuoteStatus(id: string, status: string) {
  if (!STATUS.includes(status)) return;
  const now = new Date().toISOString();
  const supabase = await createClient();
  const { error } = await supabase.from("quotes").update({
    status,
    sent_at: status === "draft" ? null : undefined,
    responded_at: status === "accepted" || status === "rejected" ? now : null,
    ...(status === "sent" ? { sent_at: now } : {}),
  }).eq("id", id);
  if (!error) await dealFollowsQuote(supabase, id, status);
  revalidatePath(`/quotes/${id}`);
}

export async function deleteQuote(id: string) {
  const { error } = await (await createClient()).from("quotes").delete().eq("id", id); // refused by the database unless draft
  redirect(error ? `/quotes/${id}?error=1` : "/quotes");
}
