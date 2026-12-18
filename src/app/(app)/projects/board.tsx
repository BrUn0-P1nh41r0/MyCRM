"use client";

import { fmtDate } from "@/lib/dates";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { NO_FILTERS, PRIORITIES, PRIORITY_DOT, STATUSES, STATUS_DOT, matchesFilters, type Priority, type Status } from "@/lib/projects";
import { addComment, addSubtask, deleteComment, deleteProjectTask, deleteSubtask, moveProjectTask, setSubtaskDone, updateTaskField } from "./actions";
import { TaskView, settleTaskEdits } from "./task-view";
import { Submit } from "@/app/(app)/submit";

export type Subtask = { id: string; title: string; done: boolean; created_at: string };
export type Comment = { id: string; body: string; created_by: string | null; created_at: string };
export type Activity = { id: string; field: string; value: string | null; created_by: string | null; created_at: string };
export type PTask = {
  id: string; title: string; description: string | null; status: Status; priority: Priority; due_date: string | null; assignee_id: string | null;
  start_date?: string | null; tags?: string; // tags joined with ", "
  kind?: string; due_time?: string | null; deal_id?: string | null; contact_id?: string | null; // sales tasks only
  project_subtasks?: Subtask[]; project_comments?: Comment[]; project_task_activity?: Activity[];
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

const filter = "rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200";

export function ProjectBoard({ projectId, projectName, tasks, members, t, mayDelete, userId }: { projectId: string; projectName: string; tasks: PTask[]; members: Member[]; t: T; mayDelete: boolean; userId: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const lostError = useCallback(() => setError(true), []);
  const actions = useMemo(() => ({
    update: updateTaskField.bind(null, projectId), remove: deleteProjectTask.bind(null, projectId),
    addSubtask: addSubtask.bind(null, projectId), setSubtaskDone: setSubtaskDone.bind(null, projectId), deleteSubtask: deleteSubtask.bind(null, projectId),
    addComment: addComment.bind(null, projectId), deleteComment: deleteComment.bind(null, projectId),
  }), [projectId]);
  useEffect(() => settleTaskEdits(tasks), [tasks]);
  const open = tasks.find((k) => k.id === openId);
  const who = (id: string | null) => members.find((m) => m.id === id)?.label;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });

  const shown = tasks.filter((k) => matchesFilters(k, filters, today));
  // The pop-up's arrows walk the board as it is shown: column by column, top to bottom.
  const order = STATUSES.flatMap((s) => shown.filter((k) => k.status === s).map((k) => k.id));
  const at = openId ? order.indexOf(openId) : -1;

  const subs = (k: PTask) => k.project_subtasks ?? [];
  const coms = (k: PTask) => k.project_comments ?? [];

  function move(id: string, status: Status, beforeId: string | null = null) {
    start(async () => setError((await moveProjectTask(projectId, id, status, beforeId)).error));
  }

  return (
    <>
      {error && <p role="alert" className="mb-2 text-red-600">{t.projectError}</p>}
      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label={t.filters}>
        <select aria-label={t.assignee} value={filters.assignee} onChange={(e) => setFilters({ ...filters, assignee: e.target.value })} className={`${filter} max-w-48`}>
          <option value="">{t.assignee}: {t.any}</option>
          <option value="none">{t.unassigned}</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
        <select aria-label={t.priority} value={filters.priority} onChange={(e) => setFilters({ ...filters, priority: e.target.value })} className={filter}>
          <option value="">{t.priority}: {t.any}</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{t[`pr_${p}`]}</option>)}
        </select>
        <select aria-label={t.dates} value={filters.due} onChange={(e) => setFilters({ ...filters, due: e.target.value })} className={filter}>
          <option value="">{t.dates}: {t.any}</option>
          <option value="overdue">{t.overdue}</option>
          <option value="week">{t.next7days}</option>
          <option value="none">{t.noDate}</option>
        </select>
        {(filters.assignee || filters.priority || filters.due) && <button type="button" onClick={() => setFilters(NO_FILTERS)} className="px-2 py-1 text-xs text-accent hover:underline">{t.clearFilters}</button>}
      </div>
      <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 ${pending ? "opacity-60" : ""}`}>
        {STATUSES.map((status) => {
          const list = shown.filter((k) => k.status === status);
          return (
            <section key={status} aria-label={t[`ps_${status}`]} onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); setOverId(null); if (id) move(id, status); }}
              className="flex min-w-0 flex-col rounded-xl border border-zinc-800 bg-zinc-900/50 p-2 sm:max-h-[max(24rem,calc(100dvh-17rem))]">
              <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
                <span className={`size-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden />{t[`ps_${status}`]}
                <span className="ml-auto text-xs font-normal text-zinc-500">{list.length}</span>
              </h2>
              <ul className="flex min-h-8 flex-col gap-1.5 overflow-y-auto">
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
                      {k.tags && (
                        <div className="mt-1 flex flex-wrap gap-1 pl-4">
                          {k.tags.split(", ").map((tag) => <span key={tag} className="rounded bg-accent/15 px-1.5 py-0.5 text-[11px] text-zinc-200 [overflow-wrap:anywhere]">{tag}</span>)}
                        </div>
                      )}
                      {(k.start_date || k.due_date || k.assignee_id || subs(k).length > 0 || coms(k).length > 0) && (
                        <div className="mt-0.5 flex flex-wrap gap-x-2 pl-4 text-xs text-zinc-500">
                          {subs(k).length > 0 && <span>✓ {subs(k).filter((x) => x.done).length}/{subs(k).length}</span>}
                          {coms(k).length > 0 && <span>💬 {coms(k).length}</span>}
                          {k.start_date && <span>{fmtDate(k.start_date)}{k.due_date ? " →" : ""}</span>}
                          {k.due_date && <span className={k.due_date < today && status !== "done" ? "text-red-600" : ""}>{fmtDate(k.due_date)}</span>}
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
        <TaskView key={open.id} actions={actions} parent={projectName} prevId={at > 0 ? order[at - 1] : undefined} nextId={at >= 0 ? order[at + 1] : undefined} onOpen={setOpenId} task={open} members={members} t={t} mayDelete={mayDelete} userId={userId}
          onClose={() => setOpenId(null)} onStatus={(s) => move(open.id, s)} onLostError={lostError} />
      )}
    </>
  );
}
