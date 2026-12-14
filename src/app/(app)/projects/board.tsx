"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { PRIORITIES, PRIORITY_DOT, STATUSES, STATUS_DOT, type Priority, type Status } from "@/lib/projects";
import { addComment, addSubtask, deleteComment, deleteProjectTask, deleteSubtask, moveProjectTask, setSubtaskDone, updateProjectTask } from "./actions";
import { Submit } from "@/app/(app)/submit";

export type Subtask = { id: string; title: string; done: boolean; created_at: string };
export type Comment = { id: string; body: string; created_by: string | null; created_at: string };
export type PTask = {
  id: string; title: string; description: string | null; status: Status; priority: Priority; due_date: string | null; assignee_id: string | null;
  project_subtasks?: Subtask[]; project_comments?: Comment[];
};
export type Member = { id: string; label: string };
type T = Record<string, string>;

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export function TaskForm({ action, task, members, t, submit }: { action: (f: FormData) => void | Promise<void>; task?: Partial<PTask>; members: Member[]; t: T; submit: string }) {
  return (
    <form action={action} className="grid grid-cols-2 gap-2">
      <input name="title" required defaultValue={task?.title} placeholder={t.taskTitle} aria-label={t.taskTitle} className={`${input} col-span-full`} />
      <textarea name="description" rows={3} defaultValue={task?.description ?? ""} placeholder={t.description} aria-label={t.description} className={`${input} col-span-full`} />
      <select name="status" defaultValue={task?.status ?? "todo"} aria-label={t.stage} className={input}>{STATUSES.map((s) => <option key={s} value={s}>{t[`ps_${s}`]}</option>)}</select>
      <select name="priority" defaultValue={task?.priority ?? "medium"} aria-label={t.priority} className={input}>{PRIORITIES.map((p) => <option key={p} value={p}>{t[`pr_${p}`]}</option>)}</select>
      <input name="due_date" type="date" defaultValue={task?.due_date ?? ""} aria-label={t.dueDate} className={input} />
      <select name="assignee_id" defaultValue={task?.assignee_id ?? ""} aria-label={t.assignee} className={input}>
        <option value="">{t.unassigned}</option>{members.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
      <Submit className="col-span-full rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{submit}</Submit>
    </form>
  );
}

export function ProjectBoard({ projectId, tasks, members, t, locale, mayDelete, userId }: { projectId: string; tasks: PTask[]; members: Member[]; t: T; locale: string; mayDelete: boolean; userId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const open = tasks.find((k) => k.id === openId);
  const who = (id: string | null) => members.find((m) => m.id === id)?.label;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
  const day = (d: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d));

  const subs = (k: PTask) => k.project_subtasks ?? [];
  const coms = (k: PTask) => k.project_comments ?? [];

  function move(id: string, status: Status, beforeId: string | null = null) {
    start(async () => setError((await moveProjectTask(projectId, id, status, beforeId)).error));
  }

  return (
    <>
      {error && <p role="alert" className="mb-2 text-red-600">{t.projectError}</p>}
      <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 ${pending ? "opacity-60" : ""}`}>
        {STATUSES.map((status) => {
          const list = tasks.filter((k) => k.status === status);
          return (
            <section key={status} aria-label={t[`ps_${status}`]} onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); setOverId(null); if (id) move(id, status); }}
              className="min-w-0 rounded-xl border border-zinc-800 bg-zinc-900/50 p-2">
              <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
                <span className={`size-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden />{t[`ps_${status}`]}
                <span className="ml-auto text-xs font-normal text-zinc-500">{list.length}</span>
              </h2>
              <ul className="flex min-h-8 flex-col gap-1.5">
                {list.map((k, i) => (
                  <li key={k.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", k.id)}
                    onDragOver={(e) => { e.preventDefault(); setOverId(k.id); }} onDragLeave={() => setOverId(null)}
                    onDrop={(e) => { e.stopPropagation(); const id = e.dataTransfer.getData("text/plain"); setOverId(null); if (id && id !== k.id) move(id, status, k.id); }}
                    className={`${overId === k.id ? "border-t-accent " : ""}cursor-grab rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-sm hover:border-zinc-600`}>
                    <button type="button" onClick={() => setOpenId(k.id)} className="block w-full text-left">
                      <div className="flex items-start gap-2">
                        <span className={`mt-1.5 size-2 shrink-0 rounded-full ${PRIORITY_DOT[k.priority]}`} title={t[`pr_${k.priority}`]} />
                        <span className={`min-w-0 font-medium [overflow-wrap:anywhere] ${status === "done" ? "text-zinc-500 line-through" : ""}`}>{k.title}</span>
                      </div>
                      {(k.due_date || k.assignee_id || subs(k).length > 0 || coms(k).length > 0) && (
                        <div className="mt-0.5 flex flex-wrap gap-x-2 pl-4 text-xs text-zinc-500">
                          {subs(k).length > 0 && <span>✓ {subs(k).filter((x) => x.done).length}/{subs(k).length}</span>}
                          {coms(k).length > 0 && <span>💬 {coms(k).length}</span>}
                          {k.due_date && <span className={k.due_date < today && status !== "done" ? "text-red-600" : ""}>{day(k.due_date)}</span>}
                          {k.assignee_id && <span className="truncate">{who(k.assignee_id) ?? ""}</span>}
                        </div>
                      )}
                    </button>
                    <div className="mt-1 flex items-center gap-1">
                      <select aria-label={`${t.moveTo}: ${k.title}`} value={k.status} onChange={(e) => move(k.id, e.target.value as Status)}
                      className="-ml-1 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0 text-[11px] text-zinc-500 hover:border-zinc-700">
                        {STATUSES.map((s) => <option key={s} value={s}>{t[`ps_${s}`]}</option>)}
                      </select>
                      <button type="button" disabled={i === 0} aria-label={`${t.moveUp}: ${k.title}`} onClick={() => move(k.id, status, list[i - 1].id)} className="rounded px-1.5 text-zinc-500 hover:bg-zinc-800 disabled:opacity-30">↑</button>
                      <button type="button" disabled={i === list.length - 1} aria-label={`${t.moveDown}: ${k.title}`} onClick={() => move(k.id, status, list[i + 2]?.id ?? null)} className="rounded px-1.5 text-zinc-500 hover:bg-zinc-800 disabled:opacity-30">↓</button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {open && (
        <Dialog onClose={() => setOpenId(null)}>
          <div className="flex items-start gap-3">
            <h2 className="min-w-0 flex-1 text-lg font-semibold">{open.title}</h2>
            <button type="button" aria-label={t.cancel} onClick={() => setOpenId(null)} className="rounded-md px-2 py-1 text-zinc-400 hover:bg-zinc-800">✕</button>
          </div>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-3">
              <TaskForm action={async (f) => { setOpenId(null); await updateProjectTask(projectId, open.id, f); }} task={open} members={members} t={t} submit={t.save} />
              {mayDelete && <form action={async () => { setOpenId(null); await deleteProjectTask(projectId, open.id); }}><Submit className="text-xs text-red-600 hover:underline">{t.delete}</Submit></form>}
            </div>
            <div className="flex flex-col gap-4">
              <Extras projectId={projectId} task={open} members={members} t={t} locale={locale} mayDelete={mayDelete} userId={userId} />
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}

// A native modal: closes with Esc or a click on the dimmed area; full screen on phones.
function Dialog({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-zinc-950 p-4 text-zinc-100 backdrop:bg-black/50 backdrop:backdrop-blur-[2px] sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:w-full sm:max-w-4xl sm:rounded-xl sm:border sm:border-zinc-800 sm:p-6">
      {children}
    </dialog>
  );
}

// Checklist and comments of one task, shown inside its open card.
function Extras({ projectId, task, members, t, locale, mayDelete, userId }: { projectId: string; task: PTask; members: Member[]; t: T; locale: string; mayDelete: boolean; userId: string }) {
  const [, start] = useTransition();
  const subs = [...(task.project_subtasks ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const coms = [...(task.project_comments ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const when = (d: string) => new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(new Date(d));
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h3 className="text-xs font-semibold text-zinc-400">{t.subtasks}</h3>
        {subs.map((s) => (
          <div key={s.id} className="flex items-center gap-2">
            <input type="checkbox" defaultChecked={s.done} aria-label={s.title} onChange={(e) => start(() => setSubtaskDone(projectId, s.id, e.target.checked))} className="size-4 accent-[#5560e8]" />
            <span className={`min-w-0 flex-1 break-words ${s.done ? "text-zinc-500 line-through" : ""}`}>{s.title}</span>
            <button type="button" aria-label={t.delete} onClick={() => start(() => deleteSubtask(projectId, s.id))} className="px-1 text-red-600">×</button>
          </div>
        ))}
        <form action={addSubtask.bind(null, projectId, task.id)} className="flex gap-2">
          <input name="title" required placeholder={t.addSubtask} aria-label={t.addSubtask} className={`${input} min-w-0 flex-1 py-1.5`} />
          <Submit className="rounded border px-3 py-1.5">+</Submit>
        </form>
      </div>
      <div className="flex flex-col gap-1.5 border-t border-zinc-800 pt-3">
        <h3 className="text-xs font-semibold text-zinc-400">{t.comments}</h3>
        {coms.map((c) => (
          <div key={c.id} className="rounded-lg bg-zinc-900 px-2.5 py-2">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="truncate">{members.find((m) => m.id === c.created_by)?.label ?? "—"} · {when(c.created_at)}</span>
              {(mayDelete || c.created_by === userId) && <button type="button" aria-label={t.delete} onClick={() => start(() => deleteComment(projectId, c.id))} className="ml-auto px-1 text-red-600">×</button>}
            </div>
            <p className="whitespace-pre-wrap break-words">{c.body}</p>
          </div>
        ))}
        <form action={addComment.bind(null, projectId, task.id)} className="flex flex-col gap-2">
          <textarea name="body" required rows={2} placeholder={t.addComment} aria-label={t.addComment} className={input} />
          <Submit className="self-start rounded border px-3 py-1.5">{t.addComment}</Submit>
        </form>
      </div>
    </>
  );
}
