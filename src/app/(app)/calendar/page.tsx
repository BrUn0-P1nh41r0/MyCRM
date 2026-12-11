import Link from "next/link";
import { getLocale, getT } from "@/i18n";
import { monthGrid, monthKey, parseMonth, shiftMonth, todayLisbon } from "@/lib/calendar";
import { createClient } from "@/lib/supabase/server";

type Entry = { key: string; label: string; href: string; done?: boolean; kind: "task" | "deal" };

export default async function Calendar({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const today = todayLisbon();
  const { year, month } = parseMonth(m, today);
  const weeks = monthGrid(year, month);
  const [from, to] = [weeks[0][0], weeks[weeks.length - 1][6]];
  const [{ data: tasks }, { data: deals }] = await Promise.all([
    supabase.from("tasks").select("id,title,due_date,due_time,done_at,kind").gte("due_date", from).lte("due_date", to).order("due_time", { nullsFirst: true }),
    supabase.from("deals").select("id,title,expected_close").in("stage", ["lead", "contacted", "discovery_call", "proposal_sent", "negotiation"]).gte("expected_close", from).lte("expected_close", to),
  ]);
  const byDay = new Map<string, Entry[]>();
  const add = (day: string, e: Entry) => byDay.set(day, [...(byDay.get(day) ?? []), e]);
  tasks?.forEach((k) => add(k.due_date, { key: k.id, label: `${k.due_time ? k.due_time.slice(0, 5) + " " : ""}${k.title}`, href: "/tasks", done: !!k.done_at, kind: "task" }));
  deals?.forEach((d) => add(d.expected_close!, { key: d.id, label: `${d.title} (${t.dealCloses})`, href: `/deals/${d.id}`, kind: "deal" }));

  const label = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
  const weekday = (i: number) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + i))); // 2024-01-01 is a Monday
  const prev = shiftMonth(year, month, -1), next = shiftMonth(year, month, 1);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Link href={`/calendar?m=${monthKey(prev.year, prev.month)}`} aria-label={t.previousMonth}>←</Link>
        <h1 className="text-2xl font-semibold capitalize">{label}</h1>
        <Link href={`/calendar?m=${monthKey(next.year, next.month)}`} aria-label={t.nextMonth}>→</Link>
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded border border-zinc-200 bg-zinc-200 text-sm dark:border-zinc-800 dark:bg-zinc-800">
        {Array.from({ length: 7 }, (_, i) => <div key={i} className="bg-zinc-50 p-1 text-center font-semibold dark:bg-zinc-900"><span className="sm:hidden">{weekday(i).slice(0, 3)}</span><span className="hidden sm:inline">{weekday(i)}</span></div>)}
        {weeks.flat().map((day) => (
          <div key={day} data-day={day} className={`min-h-24 bg-white p-1 dark:bg-zinc-950 ${day.slice(0, 7) !== monthKey(year, month) ? "opacity-40" : ""} ${day === today ? "ring-2 ring-inset ring-accent" : ""}`}>
            <div className="text-xs text-zinc-500">{Number(day.slice(8))}</div>
            <ul className="flex flex-col gap-0.5">
              {byDay.get(day)?.map((e) => (
                <li key={e.kind + e.key} className="truncate text-xs">
                  <Link href={e.href} className={`${e.done ? "line-through opacity-60" : ""} ${e.kind === "deal" ? "text-amber-700" : ""}`}>{e.label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
