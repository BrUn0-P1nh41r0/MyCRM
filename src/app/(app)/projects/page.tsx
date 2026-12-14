import Link from "next/link";
import { getT } from "@/i18n";
import { allRows } from "@/lib/paged";
import { createClient } from "@/lib/supabase/server";
import { AutoRefresh } from "../auto-refresh";
import { createProject } from "./actions";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Projects({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const t = await getT();
  const { error } = await searchParams;
  const supabase = await createClient();
  const [projects, tasks, companies, deals] = await Promise.all([
    allRows((a, b) => supabase.from("projects").select("id,name,internal,companies(name)").order("created_at", { ascending: false }).order("id").range(a, b)),
    allRows((a, b) => supabase.from("project_tasks").select("id,project_id,status").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("deals").select("id,title").order("title").order("id").range(a, b)),
  ]);
  const count = (pid: string, open: boolean) => tasks.filter((k) => k.project_id === pid && (k.status !== "done") === open).length;
  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh />
      <h1 className="text-2xl font-semibold">{t.projects}</h1>
      {error && <p role="alert" className="text-red-600">{t.projectError}</p>}
      <form action={createProject} className="grid grid-cols-2 gap-2">
        <h2 className="col-span-2 font-semibold">{t.newProject}</h2>
        <input name="name" required placeholder={t.projectName} aria-label={t.projectName} className={`${input} col-span-2`} />
        <select name="company_id" aria-label={t.company} className={input}><option value="">{t.company}: {t.none}</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="deal_id" aria-label={t.deal} className={input}><option value="">{t.deal}: {t.none}</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
        <label className="col-span-2 flex items-center gap-2 text-sm text-zinc-400"><input type="checkbox" name="internal" className="size-4 accent-[#5560e8]" />{t.internalProject}</label>
        <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.create}</Submit>
      </form>
      {!projects.length ? <p className="text-zinc-500">{t.noProjects}</p> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/projects/${p.id}`} className="block rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 hover:border-zinc-600">
                <div className="font-medium">{p.name}</div>
                <div className="text-xs text-zinc-500">{p.internal ? t.internal : (p.companies as unknown as { name: string } | null)?.name ?? "—"} · {count(p.id, true)} {t.openCount}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
