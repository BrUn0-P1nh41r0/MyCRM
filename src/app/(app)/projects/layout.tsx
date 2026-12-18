import { getT } from "@/i18n";
import { allRows } from "@/lib/paged";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { Modal } from "../modal";
import { createProject } from "./actions";
import { SidebarList, type SideProject } from "./sidebar-list";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

// Project list on the left (like ClickUp's sidebar), the open project on the right.
export default async function ProjectsLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  const supabase = await createClient();
  const [mayDelete, projects, companies, deals] = await Promise.all([
    canDelete(supabase),
    // The embedded count only counts tasks that are not done; the projects themselves are never filtered out.
    allRows((a, b) => supabase.from("projects").select("id,name,description,company_id,deal_id,internal,project_tasks(count)").neq("project_tasks.status", "done").order("name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("deals").select("id,title").order("title").order("id").range(a, b)),
  ]);
  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <aside className="lg:w-56 lg:shrink-0">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-zinc-400">{t.projects}</h2>
          <Modal errors={{ "*": t.projectError }} button="+" title={t.newProject} closeLabel={t.cancel} className="grid size-7 place-items-center rounded-md text-lg text-zinc-400 hover:bg-zinc-800 hover:text-white">
            <form action={createProject} className="grid grid-cols-2 gap-3">
              <input name="name" required placeholder={t.projectName} aria-label={t.projectName} className={`${input} col-span-2`} />
              <textarea name="description" rows={3} placeholder={t.description} aria-label={t.description} className={`${input} col-span-2`} />
              <select name="company_id" aria-label={t.company} className={input}><option value="">{t.company}: {t.none}</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <select name="deal_id" aria-label={t.deal} className={input}><option value="">{t.deal}: {t.none}</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}</select>
              <label className="col-span-2 flex items-center gap-2 text-sm text-zinc-400"><input type="checkbox" name="internal" className="size-4 accent-[#5560e8]" />{t.internalProject}</label>
              <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.create}</Submit>
            </form>
          </Modal>
        </div>
        <SidebarList
          projects={projects.map((p) => ({ id: p.id, name: p.name, description: p.description, company_id: p.company_id, deal_id: p.deal_id, internal: p.internal, count: (p.project_tasks as unknown as { count: number }[])[0]?.count ?? 0 })) satisfies SideProject[]}
          companies={companies.map((c) => ({ id: c.id, label: c.name }))} deals={deals.map((d) => ({ id: d.id, label: d.title }))} t={t as unknown as Record<string, string>} mayDelete={mayDelete} />
      </aside>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
