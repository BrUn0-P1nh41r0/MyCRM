import { getLocale, getT } from "@/i18n";
import { summarize, type Stage } from "@/lib/pipeline";
import { createClient } from "@/lib/supabase/server";
import { createDeal } from "../actions";
import { Board } from "./board";
import { allRows } from "@/lib/paged";
import { Tile } from "../tile";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Pipeline() {
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const [{ data }, contacts, companies, { data: profile }] = await Promise.all([
    supabase.from("deals").select("id,title,stage,value_once,value_monthly,contacts(full_name),companies(name)").order("created_at", { ascending: false }),
    allRows((a, b) => supabase.from("contacts").select("id,full_name").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
    supabase.from("profiles").select("pipeline_hidden").maybeSingle(),
  ]);
  const deals = (data ?? []).map((d) => ({
    id: d.id, title: d.title, stage: d.stage as Stage, value_once: Number(d.value_once), value_monthly: Number(d.value_monthly),
    party: [(d.companies as unknown as { name: string } | null)?.name, (d.contacts as unknown as { full_name: string } | null)?.full_name].filter(Boolean).join(" · "),
  }));
  const s = summarize(deals);
  const eur = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t.pipeline}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label={t.openDeals} value={String(s.openCount)} />
        <Tile label={t.openValue} value={`${eur(s.openOnce)} + ${eur(s.openMonthly)}${t.perMonth}`} />
        <Tile label={t.weightedForecast} value={`${eur(s.weightedOnce)} + ${eur(s.weightedMonthly)}${t.perMonth}`} />
        <Tile label={t.wonRecurring} value={`${eur(s.wonMonthly)}${t.perMonth}`} />
      </div>
      <Board deals={deals} t={t} locale={locale} initialHidden={(profile?.pipeline_hidden ?? []) as Stage[]} />
      <form action={createDeal} className="grid grid-cols-2 gap-2">
        <h2 className="col-span-2 font-semibold">{t.newDeal}</h2>
        <input name="title" required placeholder={t.dealTitle} className={`${input} col-span-2`} />
        <input name="value_once" inputMode="decimal" placeholder={t.valueOnce} className={input} />
        <input name="value_monthly" inputMode="decimal" placeholder={t.valueMonthly} className={input} />
        <select name="company_id" className={input}><option value="">{t.company}: {t.none}</option>{companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="contact_id" className={input}><option value="">{t.contact}: {t.none}</option>{contacts?.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select>
        <input name="expected_close" type="date" aria-label={t.expectedClose} className={input} />
        <button className="rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.create}</button>
      </form>
    </div>
  );
}
