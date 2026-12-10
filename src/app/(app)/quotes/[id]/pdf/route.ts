import { notFound } from "next/navigation";
import { renderQuotePdf } from "@/lib/quote-pdf";
import { createClient } from "@/lib/supabase/server";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("*, companies(name,nif,address,email), contacts(full_name,email)").eq("id", id).maybeSingle();
  if (!q) notFound();
  const [{ data: items }, { data: org }] = await Promise.all([
    supabase.from("quote_items").select("*").eq("quote_id", id).order("position"),
    supabase.from("organizations").select("*").eq("id", q.organization_id).single(),
  ]);
  const co = q.companies as { name: string; nif: string | null; address: string | null; email: string | null } | null;
  const ct = q.contacts as { full_name: string; email: string | null } | null;
  const pdf = await renderQuotePdf({
    number: q.number, language: q.language, issue_date: q.issue_date, valid_until: q.valid_until, notes: q.notes,
    seller: { legal_name: org?.legal_name ?? null, name: org?.name ?? "", nif: org?.nif ?? null, address: org?.address ?? null, email: org?.email ?? null, phone: org?.phone ?? null, website: org?.website ?? null, iban: org?.iban ?? null },
    client: { name: co?.name ?? ct?.full_name ?? null, nif: co?.nif ?? null, address: co?.address ?? null, email: co?.email ?? ct?.email ?? null },
    items: (items ?? []).map((i) => ({ description: i.description, quantity: Number(i.quantity), unit_price: Number(i.unit_price), discount_pct: Number(i.discount_pct), vat_rate: Number(i.vat_rate) })),
  });
  const name = `${q.language === "en" ? "Quote" : "Orcamento"}-${q.number.replace("/", "-")}.pdf`;
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"` } });
}
