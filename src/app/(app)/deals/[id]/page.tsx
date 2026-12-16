import Link from "next/link";
import { notFound } from "next/navigation";
import { getT } from "@/i18n";
import { STAGES } from "@/lib/pipeline";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { createQuote } from "../../quotes/actions";
import { deleteDeal, updateDeal } from "../../actions";
import { allRows } from "@/lib/paged";
import { CompanyContact } from "../../company-contact";
import { Submit } from "@/app/(app)/submit";
import { LinkedProjects } from "../../linked-projects";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function DealPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const t = await getT();
  const supabase = await createClient();
  const mayDelete = await canDelete(supabase);
  const { data: d } = await supabase.from("deals").select("*").eq("id", id).maybeSingle();
  if (!d) notFound();
  const [contacts, companies] = await Promise.all([
    allRows((a, b) => supabase.from("contacts").select("id,full_name,company_id").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
  ]);
  const { data: quotes } = await supabase.from("quotes").select("id,number,status").eq("deal_id", id).order("created_at");
  const tr = t as unknown as Record<string, string>;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{d.title}</h1>
      {error && <p className="text-sm text-red-600">{error === "company" ? t.quoteNeedsCompany : error === "mismatch" ? t.pairMismatch : t.lostReasonRequired}</p>}
      <form action={updateDeal.bind(null, id)} className="grid grid-cols-2 gap-2">
        <input name="title" required defaultValue={d.title} aria-label={t.dealTitle} className={`${input} col-span-2`} />
        <input name="value_once" inputMode="decimal" defaultValue={d.value_once} aria-label={t.valueOnce} className={input} />
        <input name="value_monthly" inputMode="decimal" defaultValue={d.value_monthly} aria-label={t.valueMonthly} className={input} />
        <CompanyContact companies={companies} contacts={contacts} company={d.company_id ?? ""} contact={d.contact_id ?? ""} labels={{ company: t.company, contact: t.contact, none: t.none }} className={input} />
        <input name="expected_close" type="date" defaultValue={d.expected_close ?? ""} aria-label={t.expectedClose} className={input} />
        <select name="stage" defaultValue={d.stage} aria-label={t.stage} className={input}>{STAGES.map((s) => <option key={s} value={s}>{tr[s]}</option>)}</select>
        <input name="lost_reason" defaultValue={d.lost_reason ?? ""} placeholder={t.lostReason} className={`${input} col-span-2`} />
        <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.save}</Submit>
      </form>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.quoteFromDeal}</h2>
        <ul>{quotes?.map((q) => <li key={q.id}><Link href={`/quotes/${q.id}`} className="underline">{q.number}</Link> <span className="text-sm text-zinc-500">{tr[q.status]}</span></li>)}</ul>
        {!quotes?.length && (d.company_id
          ? <form action={createQuote}><input type="hidden" name="deal_id" value={id} /><Submit className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.createQuote}</Submit></form>
          : <p className="text-sm text-zinc-500">{t.quoteNeedsCompany}</p>)}
      </section>
      <LinkedProjects by="deal_id" id={id} />
      {mayDelete && <form action={deleteDeal.bind(null, id)}><Submit className="rounded border border-red-600 px-3 py-2 text-red-600">{t.delete}</Submit></form>}
    </div>
  );
}
