import { getLocale, getT } from "@/i18n";
import { isOpen, summarize, type Stage } from "@/lib/pipeline";
import { clientOf, ofClient, type Party } from "@/lib/clients";
import { ClientSidebar } from "../client-sidebar";
import { createClient } from "@/lib/supabase/server";
import { createDeal } from "../actions";
import { AutoRefresh } from "../auto-refresh";
import { Board } from "./board";
import { allRows } from "@/lib/paged";
import { Tile } from "../tile";
import { CompanyContact } from "../company-contact";
import { Submit } from "@/app/(app)/submit";
import { Modal } from "../modal";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Pipeline({ searchParams }: { searchParams: Promise<{ error?: string; client?: string }> }) {
  const { error, client } = await searchParams;
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const [data, contacts, companies, { data: profile }] = await Promise.all([
    allRows((a, b) => supabase.from("deals").select("id,title,stage,value_once,value_monthly,contacts(id,full_name,companies(id,name)),companies(id,name)").order("created_at", { ascending: false }).order("id").range(a, b)),
    allRows((a, b) => supabase.from("contacts").select("id,full_name,company_id").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
    supabase.from("profiles").select("pipeline_hidden").maybeSingle(),
  ]);
  const all = data.map((d) => ({
    id: d.id, title: d.title, stage: d.stage as Stage, value_once: Number(d.value_once), value_monthly: Number(d.value_monthly),
    client: clientOf(d as unknown as Party),
    party: [(d.companies as unknown as { name: string } | null)?.name, (d.contacts as unknown as { full_name: string } | null)?.full_name].filter(Boolean).join(" · "),
  }));
  const deals = ofClient(all, client);
  const s = summarize(deals);
  const eur = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <ClientSidebar path="/pipeline" current={client} labels={t} items={all.map((d) => ({ client: d.client, open: isOpen(d.stage) }))} />
      <div className="flex min-w-0 flex-1 flex-col gap-6">
      <AutoRefresh />
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t.pipeline}</h1>
        <Modal errors={{ "*": t.projectError, mismatch: t.pairMismatch }} button={`+ ${t.newDeal}`} title={t.newDeal} closeLabel={t.cancel} className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover">
          <form action={createDeal} className="grid grid-cols-2 gap-2">
            <input name="title" required placeholder={t.dealTitle} className={`${input} col-span-2`} />
            <input name="value_once" inputMode="decimal" placeholder={t.valueOnce} className={input} />
            <input name="value_monthly" inputMode="decimal" placeholder={t.valueMonthly} className={input} />
            <CompanyContact key={client ?? "all"} company={client?.startsWith("company:") ? client.slice(8) : ""} contact={client?.startsWith("contact:") ? client.slice(8) : ""} companies={companies} contacts={contacts} labels={{ company: t.company, contact: t.contact, none: t.none }} className={input} />
            <input name="expected_close" type="date" aria-label={t.expectedClose} className={input} />
            <Submit className="rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.create}</Submit>
          </form>
        </Modal>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label={t.openDeals} value={String(s.openCount)} />
        <Tile label={t.openValue} value={`${eur(s.openOnce)} + ${eur(s.openMonthly)}${t.perMonth}`} />
        <Tile label={t.weightedForecast} value={`${eur(s.weightedOnce)} + ${eur(s.weightedMonthly)}${t.perMonth}`} />
        <Tile label={t.wonRecurring} value={`${eur(s.wonMonthly)}${t.perMonth}`} />
      </div>
      <Board deals={deals} t={t} locale={locale} initialHidden={(profile?.pipeline_hidden ?? []) as Stage[]} />
      {error === "mismatch" && <p role="alert" className="text-sm text-red-600">{t.pairMismatch}</p>}
      </div>
    </div>
  );
}
