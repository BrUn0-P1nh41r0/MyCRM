import Link from "next/link";
import { getT } from "@/i18n";
import { allRows } from "@/lib/paged";
import { createClient } from "@/lib/supabase/server";

// The projects attached to a company or a deal, shown on its page.
export async function LinkedProjects({ by, id }: { by: "company_id" | "deal_id"; id: string }) {
  const [t, supabase] = await Promise.all([getT(), createClient()]);
  const projects = await allRows((a, b) => supabase.from("projects").select("id,name,project_tasks(count)").eq(by, id).neq("project_tasks.status", "done").order("name").order("id").range(a, b));
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-semibold">{t.projects}</h2>
      {projects.length ? (
        <ul className="divide-y divide-zinc-800">
          {projects.map((p) => (
            <li key={p.id} className="flex items-baseline gap-2 py-2">
              <Link href={`/projects/${p.id}`} className="min-w-0 [overflow-wrap:anywhere]">{p.name}</Link>
              <span className="text-sm text-zinc-500">{(p.project_tasks as unknown as { count: number }[])[0]?.count ?? 0} {t.openCount}</span>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-zinc-500">{t.noProjects}</p>}
    </section>
  );
}
