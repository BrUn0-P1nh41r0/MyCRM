import { getLocale, getT } from "@/i18n";
import { todayLisbon } from "@/lib/calendar";
import { eur } from "@/lib/quote";
import { buildReport, type ReportDeal } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/paged";

type Row = { label: string; value: number; text: string };

// Horizontal bars, one series: the value is printed on every row, so the numbers are readable without the colour.
function Bars({ title, rows, empty }: { title: string; rows: Row[]; empty: string }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">{title}</h2>
      {!max ? <p className="text-sm text-zinc-500">{empty}</p> : (
        <ul className="flex flex-col gap-1.5">
          {rows.map((r) => (
            <li key={r.label} className="grid grid-cols-[9rem_1fr_6rem] items-center gap-2 text-sm" title={`${r.label}: ${r.text}`}>
              <span className="truncate text-zinc-600 dark:text-zinc-400">{r.label}</span>
              <span className="h-3"><span className="block h-3 rounded-r-[4px] bg-[#257de0] dark:bg-[#338ced]" style={{ width: `${r.value ? Math.max((r.value / max) * 100, 2) : 0}%` }} /></span>
              <span className="text-right tabular-nums">{r.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const Tile = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <div className="rounded border border-zinc-200 p-3 dark:border-zinc-800">
    <div className="text-xs text-zinc-500">{label}</div>
    <div className="text-xl font-semibold tabular-nums">{value}</div>
    {note && <div className="text-xs text-zinc-500">{note}</div>}
  </div>
);

export default async function Reports() {
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const [deals, quotes, { count: overdue }] = await Promise.all([
    allRows((a, b) => supabase.from("deals").select("stage,value_once,value_monthly,created_at,closed_at,lost_reason").order("id").range(a, b)),
    allRows((a, b) => supabase.from("quotes").select("status").order("id").range(a, b)),
    supabase.from("tasks").select("id", { count: "exact", head: true }).is("done_at", null).lt("due_date", todayLisbon()),
  ]);
  const r = buildReport(deals.map((d) => ({ ...d, value_once: Number(d.value_once), value_monthly: Number(d.value_monthly) })) as ReportDeal[], quotes.map((q) => q.status));
  const tr = t as unknown as Record<string, string>;
  const money = (n: number) => eur(Math.round(n * 100), locale);
  const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);
  const monthName = (key: string) => new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-01T00:00:00Z`));
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t.reports}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label={t.mrr} value={money(r.mrr)} />
        <Tile label={t.arr} value={money(r.arr)} />
        <Tile label={t.openPipelineOnce} value={money(r.pipeline.openOnce)} note={`${t.weightedForecast}: ${money(r.pipeline.weightedOnce)}`} />
        <Tile label={t.wonThisMonth} value={money(r.wonThisMonth.once)} note={`${r.wonThisMonth.count} · +${money(r.wonThisMonth.monthly)}${t.perMonth}`} />
        <Tile label={t.winRate} value={pct(r.winRate)} note={r.recentClosed ? `${r.recentWon} ${t.wonOf} ${r.recentClosed} ${t.closedWord}` : t.noData} />
        <Tile label={t.avgDeal} value={r.avgDeal === null ? "–" : money(r.avgDeal)} />
        <Tile label={t.avgCycle} value={r.avgCycleDays === null ? "–" : `${Math.round(r.avgCycleDays)} ${t.days}`} />
        <Tile label={t.quoteAcceptance} value={pct(r.quotes.acceptance)} note={r.quotes.accepted + r.quotes.rejected ? `${r.quotes.accepted} ${t.acceptedOf} ${r.quotes.accepted + r.quotes.rejected} ${t.answered}` : t.noData} />
        <Tile label={t.overdueTasks} value={String(overdue ?? 0)} />
      </div>
      <p className="text-xs text-zinc-500">{t.mrrNote}</p>
      <Bars title={t.dealsByStage} empty={t.noData} rows={r.byStage.map((s) => ({ label: tr[s.stage], value: s.count, text: String(s.count) }))} />
      <Bars title={t.wonPerMonth} empty={t.noData} rows={r.months.map((m) => ({ label: monthName(m.key), value: m.once, text: money(m.once) }))} />
      <Bars title={t.lostReasons} empty={t.noData} rows={r.lostReasons.map(([label, n]) => ({ label, value: n, text: String(n) }))} />
    </div>
  );
}
