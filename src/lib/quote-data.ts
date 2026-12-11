import { createClient } from "@/lib/supabase/server";
import type { PdfQuote } from "@/lib/quote-pdf";

type Db = Awaited<ReturnType<typeof createClient>>;

// Single loader for everything the PDF needs, shared by the download route and the email-sending action.
export async function loadQuote(supabase: Db, id: string) {
  const { data: q } = await supabase.from("quotes").select("*, companies(name,nif,address,email), contacts(full_name,email), deals(contact_id, contacts(full_name,email))").eq("id", id).maybeSingle();
  if (!q) return null;
  const [{ data: items }, { data: org }] = await Promise.all([
    supabase.from("quote_items").select("*").eq("quote_id", id).order("position"),
    supabase.from("organizations").select("*").eq("id", q.organization_id).single(),
  ]);
  const co = q.companies as { name: string; nif: string | null; address: string | null; email: string | null } | null;
  // A quote without its own contact uses the deal's contact, so a contact added to the deal later still reaches the quote.
  const deal = q.deals as { contact_id: string | null; contacts: { full_name: string; email: string | null } | null } | null;
  const ct = (q.contacts as { full_name: string; email: string | null } | null) ?? deal?.contacts ?? null;
  const pdf: PdfQuote = {
    number: q.number, language: q.language, issue_date: q.issue_date, valid_until: q.valid_until, notes: q.notes,
    seller: { legal_name: org?.legal_name ?? null, name: org?.name ?? "", nif: org?.nif ?? null, address: org?.address ?? null, email: org?.email ?? null, phone: org?.phone ?? null, website: org?.website ?? null, iban: org?.iban ?? null },
    client: { name: co?.name ?? ct?.full_name ?? null, nif: co?.nif ?? null, address: co?.address ?? null, email: co?.email ?? ct?.email ?? null },
    items: (items ?? []).map((i) => ({ description: i.description, quantity: Number(i.quantity), unit_price: Number(i.unit_price), discount_pct: Number(i.discount_pct), vat_rate: Number(i.vat_rate) })),
  };
  return { pdf, contactId: (q.contact_id ?? deal?.contact_id ?? null) as string | null, contactName: ct?.full_name ?? null, to: ct?.email ?? co?.email ?? "" };
}
