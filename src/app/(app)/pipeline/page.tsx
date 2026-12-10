import { getLocale, getT } from "@/i18n";
import { summarize, type Stage } from "@/lib/pipeline";
import { createClient } from "@/lib/supabase/server";
import { createDeal } from "../actions";
import { Board } from "./board";
import { allRows } from "@/lib/paged";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Pipeline() {
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const [{ data }, contacts, companies] = await Promise.all([
    supabase.from("deals").select("id,title,stage,value_once,value_monthly,contacts(full_name),companies(name)").order("created_at", { ascending: false }),
    allRows((a, b) => supabase.from("contacts").select("id,full_name").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
  ]);
  const deals = (data ?? []).map((d) => ({
    id: d.id, title: d.title, stage: d.stage as Stage, value_once: Number(d.value_once), value_monthly: Number(d.value_monthly),
    party: [(d.companies as unknown as { name: string } | null)?.name, (d.contacts as unknown as { full_name: string } | null)?.full_name].filter(Boolean).join(" · "),
  }));
  const s = summarize(deals);
  const eur = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);
  const stat = (label: string, value: string) => (
    <div className="rounded border border-zinc-200 p-3 dark:border-zinc-800"><div className="text-xs text-zinc-500">{label}</div><div className="font-semibold">{value}</div></div>
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t.pipeline}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stat(t.openDeals, String(s.openCount))}
        {stat(t.openValue, `${eur(s.openOnce)} + ${eur(s.openMonthly)}${t.perMonth}`)}
        {stat(t.weightedForecast, `${eur(s.weightedOnce)} + ${eur(s.weightedMonthly)}${t.perMonth}`)}
        {stat(t.wonRecurring, `${eur(s.wonMonthly)}${t.perMonth}`)}
      </div>
      {/* Break out of the page's max width so more columns fit; the board still scrolls sideways on narrow screens. */}
      <div className="relative left-1/2 w-[calc(100vw-3rem)] -translate-x-1/2">
        <Board deals={deals} t={t} locale={locale} />
      </div>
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
