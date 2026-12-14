"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Dialog } from "../modal";
import { deleteProject, updateProject } from "./actions";
import { Submit } from "@/app/(app)/submit";

export type SideProject = { id: string; name: string; description: string | null; company_id: string | null; deal_id: string | null; internal: boolean; count: number };
type Opt = { id: string; label: string };
type T = Record<string, string>;

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

// The project list. Each row has a "..." button (shown on hover) with a small menu: Edit opens one shared pop-up filled with that project; Delete (owner only, after a confirm) removes it.
export function SidebarList({ projects, companies, deals, t, mayDelete }: { projects: SideProject[]; companies: Opt[]; deals: Opt[]; t: T; mayDelete: boolean }) {
  const path = usePathname();
  const [, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const [menu, setMenu] = useState<{ id: string; top: number; left: number } | null>(null);
  const [editing, setEditing] = useState<{ p: SideProject; n: number } | null>(null); // n makes the form start fresh on every open

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    // A press on the menu itself must not close it, or the click on Edit never happens.
    const down = (e: Event) => { if (!(e.target as Element).closest?.('[role="menu"]')) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); };
  }, [menu]);

  return (
    <>
      <nav className="flex gap-1 overflow-x-auto lg:flex-col">
        {projects.map((p) => {
          const href = `/projects/${p.id}`, active = path === href, open = menu?.id === p.id;
          return (
            <div key={p.id} className={`group flex shrink-0 items-center rounded-md ${active ? "bg-accent/15" : "hover:bg-zinc-800"}`}>
              <Link href={href} aria-current={active ? "page" : undefined} className={`flex min-w-0 flex-1 items-center justify-between gap-3 whitespace-nowrap py-1.5 pl-2.5 text-sm ${active ? "text-white" : "text-zinc-400 group-hover:text-white"}`}>
                <span className="truncate">{p.name}</span>
                {p.count > 0 && <span className="text-xs text-zinc-500">{p.count}</span>}
              </Link>
              <button type="button" aria-label={`${t.menu}: ${p.name}`} aria-haspopup="menu" aria-expanded={open}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu(open ? null : { id: p.id, top: r.bottom + 4, left: Math.max(8, r.right - 150) }); }}
                className={`mx-1 grid size-6 shrink-0 place-items-center rounded text-zinc-400 hover:bg-zinc-700 hover:text-white focus-visible:opacity-100 [@media(hover:none)]:opacity-100 ${open ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>⋯</button>
            </div>
          );
        })}
      </nav>
      {menu && (
        <div role="menu" style={{ top: menu.top, left: menu.left }} onPointerDown={(e) => e.stopPropagation()} className="fixed z-50 w-[150px] rounded-md border border-zinc-700 bg-zinc-900 p-1 shadow-lg">
          <button type="button" role="menuitem" autoFocus onClick={() => { setEditing((e) => ({ p: projects.find((p) => p.id === menu.id)!, n: (e?.n ?? 0) + 1 })); setMenu(null); dialog.current?.showModal(); }}
            className="w-full rounded px-2.5 py-1.5 text-left text-sm text-zinc-200 hover:bg-zinc-800">{t.editTask}</button>
          {mayDelete && <button type="button" role="menuitem" onClick={() => { const p = projects.find((x) => x.id === menu.id)!; setMenu(null); if (confirm(`${t.deleteProject}: ${p.name}?`)) start(() => deleteProject(p.id)); }}
            className="w-full rounded px-2.5 py-1.5 text-left text-sm text-red-600 hover:bg-zinc-800">{t.deleteProject}</button>}
        </div>
      )}
      <Dialog dialogRef={dialog} title={t.editTask} closeLabel={t.cancel}>
        {editing && (
          <form key={editing.n} action={updateProject.bind(null, editing.p.id)} className="grid grid-cols-2 gap-3">
            <input name="name" required defaultValue={editing.p.name} aria-label={t.projectName} className={`${input} col-span-2`} />
            <textarea name="description" rows={3} defaultValue={editing.p.description ?? ""} placeholder={t.description} aria-label={t.description} className={`${input} col-span-2`} />
            <select name="company_id" defaultValue={editing.p.company_id ?? ""} aria-label={t.company} className={input}><option value="">{t.company}: {t.none}</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
            <select name="deal_id" defaultValue={editing.p.deal_id ?? ""} aria-label={t.deal} className={input}><option value="">{t.deal}: {t.none}</option>{deals.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select>
            <label className="col-span-2 flex items-center gap-2 text-sm text-zinc-400"><input type="checkbox" name="internal" defaultChecked={editing.p.internal} className="size-4 accent-[#5560e8]" />{t.internalProject}</label>
            <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.save}</Submit>
          </form>
        )}
      </Dialog>
    </>
  );
}
