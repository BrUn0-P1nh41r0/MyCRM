import Link from "next/link";
import { getT } from "@/i18n";
import { allRows } from "@/lib/paged";
import { createClient } from "@/lib/supabase/server";
import { AutoRefresh } from "../auto-refresh";

// Overview when no project is open; the list and "new project" live in the sidebar (layout.tsx).
export default async function Projects({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const t = await getT();
  const { error } = await searchParams;
  const supabase = await createClient();
  const projects = await allRows((a, b) => supabase.from("projects").select("id,name,internal,companies(name),project_tasks(count)").neq("project_tasks.status", "done").order("created_at", { ascending: false }).order("id").range(a, b));
  return (
    <div className="flex flex-col gap-6">
      <AutoRefresh />
      <h2 className="text-2xl font-semibold">{t.projects}</h2>
      {error && <p role="alert" className="text-red-600">{t.projectError}</p>}
      {!projects.length ? <p className="text-zinc-500">{t.noProjects}</p> : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map((p) => (
            <li key={p.id}>
              <Link href={`/projects/${p.id}`} className="block rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 hover:border-zinc-600">
                <div className="font-medium">{p.name}</div>
                <div className="text-xs text-zinc-500">{p.internal ? t.internal : (p.companies as unknown as { name: string } | null)?.name ?? "—"} · {(p.project_tasks as unknown as { count: number }[])[0]?.count ?? 0} {t.openCount}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
