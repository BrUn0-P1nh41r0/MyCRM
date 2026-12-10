import { notFound } from "next/navigation";
import { getT } from "@/i18n";
import { STAGES } from "@/lib/pipeline";
import { createClient } from "@/lib/supabase/server";
import { deleteDeal, updateDeal } from "../../actions";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function DealPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const t = await getT();
  const supabase = await createClient();
  const { data: d } = await supabase.from("deals").select("*").eq("id", id).maybeSingle();
  if (!d) notFound();
  const [{ data: contacts }, { data: companies }] = await Promise.all([
    supabase.from("contacts").select("id,full_name").order("full_name"),
    supabase.from("companies").select("id,name").order("name"),
  ]);
  const tr = t as unknown as Record<string, string>;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{d.title}</h1>
      {error && <p className="text-sm text-red-600">{t.lostReasonRequired}</p>}
      <form action={updateDeal.bind(null, id)} className="grid grid-cols-2 gap-2">
        <input name="title" required defaultValue={d.title} aria-label={t.dealTitle} className={`${input} col-span-2`} />
        <input name="value_once" inputMode="decimal" defaultValue={d.value_once} aria-label={t.valueOnce} className={input} />
        <input name="value_monthly" inputMode="decimal" defaultValue={d.value_monthly} aria-label={t.valueMonthly} className={input} />
        <select name="company_id" defaultValue={d.company_id ?? ""} className={input}><option value="">{t.company}: {t.none}</option>{companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="contact_id" defaultValue={d.contact_id ?? ""} className={input}><option value="">{t.contact}: {t.none}</option>{contacts?.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select>
        <input name="expected_close" type="date" defaultValue={d.expected_close ?? ""} aria-label={t.expectedClose} className={input} />
        <select name="stage" defaultValue={d.stage} aria-label={t.stage} className={input}>{STAGES.map((s) => <option key={s} value={s}>{tr[s]}</option>)}</select>
        <input name="lost_reason" defaultValue={d.lost_reason ?? ""} placeholder={t.lostReason} className={`${input} col-span-2`} />
        <button className="col-span-2 rounded bg-black px-3 py-2 text-white dark:bg-white dark:text-black">{t.save}</button>
      </form>
      <form action={deleteDeal.bind(null, id)}><button className="rounded border border-red-600 px-3 py-2 text-red-600">{t.delete}</button></form>
    </div>
  );
}
