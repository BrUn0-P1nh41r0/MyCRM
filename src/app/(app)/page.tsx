import { locales, getLocale, getT } from "@/i18n";
import { todayLisbon } from "@/lib/calendar";
import { runStale } from "@/lib/automations-run";
import { allRows } from "@/lib/paged";
import { STAGE_DOT } from "@/lib/pipeline";
import { eur } from "@/lib/quote";
import { buildReport, type ReportDeal } from "@/lib/reports";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { TaskRow, type TaskItem } from "./tasks/task-row";
import { Tile } from "./tile";
import { setLocale, signOut } from "../actions";
import { Submit } from "@/app/(app)/submit";

export default async function Home() {
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const { data } = await supabase.auth.getClaims();
  await runStale(supabase).catch(() => {});
  const today = todayLisbon();
  const [mayDelete, { data: due }, { count: overdue }, deals] = await Promise.all([
    canDelete(supabase),
    supabase.from("tasks").select("id,title,kind,due_date,due_time,contacts(id,full_name),deals(id,title)")
      .is("done_at", null).lte("due_date", today).order("due_date").order("due_time", { nullsFirst: true }).limit(15),
    supabase.from("tasks").select("id", { count: "exact", head: true }).is("done_at", null).lt("due_date", today),
    allRows((a, b) => supabase.from("deals").select("stage,value_once,value_monthly,created_at,closed_at,lost_reason").order("id").range(a, b)),
  ]);
  const reminders: TaskItem[] = (due ?? []).map((k) => ({
    id: k.id, title: k.title, kind: k.kind, due_date: k.due_date, due_time: k.due_time, done: false,
    contact: k.contacts as unknown as TaskItem["contact"], deal: k.deals as unknown as TaskItem["deal"],
  }));
  const r = buildReport(deals.map((d) => ({ ...d, value_once: Number(d.value_once), value_monthly: Number(d.value_monthly) })) as ReportDeal[], []);
  const tr = t as unknown as Record<string, string>;
  const money = (n: number) => eur(Math.round(n * 100), locale);
  const email = String(data?.claims.email ?? "");
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t.welcome}, {email.split("@")[0]}</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label={t.mrr} value={money(r.mrr)} note={`${t.arr}: ${money(r.arr)}`} />
        <Tile label={t.openPipelineOnce} value={money(r.pipeline.openOnce)} note={`${t.weightedForecast}: ${money(r.pipeline.weightedOnce)}`} />
        <Tile label={t.wonThisMonth} value={money(r.wonThisMonth.once)} note={`${r.wonThisMonth.count} · +${money(r.wonThisMonth.monthly)}${t.perMonth}`} />
        <Tile label={t.overdueTasks} value={String(overdue ?? 0)} href="/my-tasks" />
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 lg:col-span-3">
          <h2 className="mb-2 font-semibold">{t.dueToday}</h2>
          {reminders.length ? (
            <ul className="divide-y divide-zinc-800">
              {reminders.map((k) => <TaskRow key={k.id} task={k} t={tr} overdue={k.due_date < today} mayDelete={mayDelete} />)}
            </ul>
          ) : <p className="text-sm text-zinc-500">{t.nothingDue}</p>}
        </section>
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 lg:col-span-2">
          <h2 className="mb-2 font-semibold">{t.dealsByStage}</h2>
          <ul className="flex flex-col gap-1.5 text-sm">
            {r.byStage.map((s) => (
              <li key={s.stage} className="flex items-center gap-2">
                <span className={`size-2 rounded-full ${STAGE_DOT[s.stage]}`} aria-hidden />
                <span className="text-zinc-400">{tr[s.stage]}</span>
                <span className="ml-auto tabular-nums">{s.count}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="flex items-center justify-end gap-4 text-sm text-zinc-500">
        <div className="flex items-center gap-2">
          <span>{t.language}:</span>
          {locales.map((l) => (
            <form key={l} action={setLocale.bind(null, l)}>
              <button className={l === locale ? "font-bold text-white underline" : ""}>{l}</button>
            </form>
          ))}
        </div>
        <form action={signOut}>
          <Submit className="rounded-lg border px-3 py-1.5">{t.signOut}</Submit>
        </form>
      </div>
    </main>
  );
}
