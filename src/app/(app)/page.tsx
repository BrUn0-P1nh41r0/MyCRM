import { locales, getLocale, getT } from "@/i18n";
import { todayLisbon } from "@/lib/calendar";
import { runStale } from "@/lib/automations-run";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { TaskRow, type TaskItem } from "./tasks/task-row";
import { setLocale, signOut } from "../actions";

export default async function Home() {
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const { data } = await supabase.auth.getClaims();
  await runStale(supabase).catch(() => {});
  const mayDelete = await canDelete(supabase);
  const today = todayLisbon();
  const { data: due } = await supabase
    .from("tasks").select("id,title,kind,due_date,due_time,contacts(id,full_name),deals(id,title)")
    .is("done_at", null).lte("due_date", today).order("due_date").order("due_time", { nullsFirst: true }).limit(15);
  const reminders: TaskItem[] = (due ?? []).map((k) => ({
    id: k.id, title: k.title, kind: k.kind, due_date: k.due_date, due_time: k.due_time, done: false,
    contact: k.contacts as unknown as TaskItem["contact"], deal: k.deals as unknown as TaskItem["deal"],
  }));
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6">
      <h1 className="text-2xl font-semibold">
        {t.welcome}, {String(data?.claims.email ?? "")}
      </h1>
      <section className="w-full max-w-xl">
        <h2 className="font-semibold">{t.dueToday}</h2>
        {reminders.length ? (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {reminders.map((k) => <TaskRow key={k.id} task={k} t={t as unknown as Record<string, string>} overdue={k.due_date < today} mayDelete={mayDelete} />)}
          </ul>
        ) : <p className="text-zinc-500">{t.nothingDue}</p>}
      </section>
      <div className="flex items-center gap-2">
        <span>{t.language}:</span>
        {locales.map((l) => (
          <form key={l} action={setLocale.bind(null, l)}>
            <button className={l === locale ? "font-bold underline" : ""}>{l}</button>
          </form>
        ))}
      </div>
      <form action={signOut}>
        <button className="rounded border px-3 py-2">{t.signOut}</button>
      </form>
    </main>
  );
}
