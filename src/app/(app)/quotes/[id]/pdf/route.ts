import { notFound } from "next/navigation";
import { renderQuotePdf } from "@/lib/quote-pdf";
import { loadQuote } from "@/lib/quote-data";
import { createClient } from "@/lib/supabase/server";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const q = await loadQuote(await createClient(), id);
  if (!q) notFound();
  const pdf = await renderQuotePdf(q.pdf);
  const name = `${q.pdf.language === "en" ? "Quote" : "Orcamento"}-${q.pdf.number.replace("/", "-")}.pdf`;
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"` } });
}
