"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { PRIORITIES, STATUSES, applyEdits, dropEdit, noteEdit, settleEdits, type Priority, type Status, type TaskEdits } from "@/lib/projects";
import { addComment, addSubtask, deleteComment, deleteProjectTask, deleteSubtask, setSubtaskDone, updateTaskField } from "./actions";
import type { Member, PTask } from "./board";
import { Submit } from "@/app/(app)/submit";

type T = Record<string, string>;
type SaveState = "idle" | "saving" | "saved" | "error";

const STATUS_PILL: Record<Status, string> = {
  todo: "bg-zinc-800 text-zinc-200", in_progress: "bg-sky-400/15 text-sky-300", in_review: "bg-amber-400/15 text-amber-200", done: "bg-green-400/15 text-green-300",
};
const FLAG: Record<Priority, string> = { low: "text-zinc-500", medium: "text-sky-400", high: "text-amber-400", urgent: "text-red-400" };
const field = "w-full rounded-md border border-transparent bg-transparent hover:border-zinc-700";
const box = "rounded border border-zinc-700 bg-zinc-900 px-3 py-2";

// Outside the pop-up on purpose: reopening a task before its save has come back must show what was typed, not the old props.
const unsettled = new Map<string, TaskEdits>();

export function settleTaskEdits(tasks: PTask[]) {
  for (const task of tasks) {
    const edits = unsettled.get(task.id);
    if (edits) settleEdits(edits, task);
  }
}

// Saves edited fields one request at a time, always with the latest value. A failed value is kept and sent again on the next try.
function useSaver(projectId: string, task: PTask, onLostError: () => void) {
  const taskId = task.id;
  const [state, setState] = useState<SaveState>("idle");
  const pending = useRef(new Map<string, string>());
  const running = useRef(false);
  const mounted = useRef(true);

  const flush = useCallback(async () => {
    if (running.current || !pending.current.size) return;
    running.current = true;
    setState("saving");
    const failed = new Map<string, string>();
    while (pending.current.size) {
      const [name, value] = pending.current.entries().next().value!;
      pending.current.delete(name);
      let ok = false;
      try { ok = !(await updateTaskField(projectId, taskId, name, value)).error; } catch {}
      if (ok) failed.delete(name); else failed.set(name, value);
    }
    failed.forEach((value, name) => pending.current.set(name, value));
    running.current = false;
    setState(failed.size ? "error" : "saved");
    if (failed.size && !mounted.current) {
      failed.forEach((value, name) => { const edits = unsettled.get(taskId); if (edits) dropEdit(edits, name, value); });
      onLostError();
    }
  }, [projectId, taskId, onLostError]);

  // Closing the pop-up (Esc, X, click outside) removes it without a blur, so whatever is still unsent goes now.
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; void flush(); };
  }, [flush]);

  const set = (name: string, value: string) => {
    let edits = unsettled.get(taskId);
    if (!edits) unsettled.set(taskId, (edits = new Map()));
    noteEdit(edits, task, name, value);
    pending.current.set(name, value);
  };
  return { state, set, flush };
}

function autoGrow(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 2}px`;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid min-h-10 grid-cols-[7rem_minmax(0,1fr)] items-center gap-2 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
      <span className="text-zinc-400">{label}</span>
      {children}
    </label>
  );
}

// Render with key={task.id}: the fields are uncontrolled, so a refresh of the page never overwrites what is being typed.
export function TaskView({ projectId, projectName, task, members, t, mayDelete, userId, prevId, nextId, onOpen, onClose, onStatus, onLostError }: {
  projectId: string; projectName: string; task: PTask; members: Member[]; t: T; mayDelete: boolean; userId: string;
  prevId?: string; nextId?: string; onOpen: (id: string) => void; onClose: () => void; onStatus: (s: Status) => void; onLostError: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLTextAreaElement>(null);
  const description = useRef<HTMLTextAreaElement>(null);
  const [initial] = useState(() => applyEdits(task, unsettled.get(task.id)));
  const lastTitle = useRef(initial.title);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [due, setDue] = useState(initial.due_date ?? "");
  const [priority, setPriority] = useState(initial.priority);
  const { state, set, flush } = useSaver(projectId, task, onLostError);

  useLayoutEffect(() => {
    dialog.current?.showModal();
    autoGrow(title.current);
    autoGrow(description.current);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const saveNow = (name: string, value: string) => { set(name, value); void flush(); };

  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === dialog.current) onClose(); }} aria-label={task.title}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-zinc-950 p-0 text-zinc-100 backdrop:bg-black/50 backdrop:backdrop-blur-[2px] sm:m-auto sm:h-[min(52rem,92dvh)] sm:w-[min(76rem,calc(100vw-2rem))] sm:rounded-xl sm:border sm:border-zinc-800">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-zinc-800 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <span className="min-w-0 truncate text-sm text-zinc-400">{projectName} <span aria-hidden className="text-zinc-500">/</span> <span className="text-zinc-100">{task.title}</span></span>
          <span role="status" className="min-w-0 flex-1 text-right text-xs text-zinc-500">
            {state === "saving" && t.saving}
            {state === "saved" && t.saved}
            {state === "error" && <span className="text-red-600">{t.saveFailed} <button type="button" onClick={() => void flush()} className="underline">{t.retry}</button></span>}
          </span>
          <div className="flex shrink-0">
            <button type="button" aria-label={t.prevTask} title={t.prevTask} disabled={!prevId} onClick={() => prevId && onOpen(prevId)} className="grid size-9 place-items-center rounded-md text-zinc-400 hover:bg-zinc-800 disabled:opacity-30">↑</button>
            <button type="button" aria-label={t.nextTask} title={t.nextTask} disabled={!nextId} onClick={() => nextId && onOpen(nextId)} className="grid size-9 place-items-center rounded-md text-zinc-400 hover:bg-zinc-800 disabled:opacity-30">↓</button>
          </div>
          <button type="button" aria-label={t.close} onClick={onClose} className="grid size-9 place-items-center rounded-md text-zinc-400 hover:bg-zinc-800">✕</button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto md:grid md:grid-cols-[minmax(0,1fr)_20rem] md:overflow-hidden lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6 md:overflow-y-auto">
            <textarea ref={title} rows={1} maxLength={300} defaultValue={initial.title} aria-label={t.taskTitle}
              onInput={(e) => { autoGrow(e.currentTarget); const v = e.currentTarget.value.trim(); if (v) set("title", v); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
              onBlur={(e) => {
                const v = e.currentTarget.value.trim();
                if (!v) { set("title", lastTitle.current); e.currentTarget.value = lastTitle.current; autoGrow(e.currentTarget); }
                else lastTitle.current = v;
                void flush();
              }}
              className={`${field} -mx-2 resize-none overflow-hidden px-2 py-1 text-2xl font-semibold [overflow-wrap:anywhere]`} />
            <div className="flex flex-col gap-1">
              <Row label={t.statusLabel}>
                <select key={task.status} defaultValue={task.status} onChange={(e) => onStatus(e.target.value as Status)}
                  className={`w-fit cursor-pointer appearance-none rounded-md border border-transparent px-3 py-1.5 text-xs font-semibold uppercase tracking-wide ${STATUS_PILL[task.status]}`}>
                  {STATUSES.map((s) => <option key={s} value={s} className="bg-zinc-900 text-zinc-100">{t[`ps_${s}`]}</option>)}
                </select>
              </Row>
              <Row label={t.assignee}>
                <select defaultValue={initial.assignee_id ?? ""} onChange={(e) => saveNow("assignee_id", e.target.value)} className={`${field} cursor-pointer appearance-none truncate px-2 py-1.5`}>
                  <option value="" className="bg-zinc-900">{t.unassigned}</option>
                  {members.map((m) => <option key={m.id} value={m.id} className="bg-zinc-900">{m.label}</option>)}
                </select>
              </Row>
              <div className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <Row label={t.dates}>
                    {/* The date shows in European format; the native picker lies invisible on top of it, and becomes visible for keyboard users. */}
                    <span className="relative block rounded-md border border-transparent px-2 py-1.5 hover:border-zinc-700">
                      <span className={due ? "" : "text-zinc-500"}>{due ? fmtDate(due) : t.empty}</span>
                      <input type="date" value={due} aria-label={t.dueDate}
                        onClick={(e) => { try { e.currentTarget.showPicker(); } catch {} }}
                        onChange={(e) => { const v = e.target.value; setDue(v); if (!v || /^20\d\d-/.test(v)) saveNow("due_date", v); }}
                        className="absolute inset-0 w-full cursor-pointer rounded-md bg-zinc-950 px-2 opacity-0 focus-visible:opacity-100" />
                    </span>
                  </Row>
                </div>
                {due && <button type="button" aria-label={t.clearDate} onClick={() => { setDue(""); saveNow("due_date", ""); }} className="grid size-9 place-items-center rounded-md text-zinc-500 hover:bg-zinc-800">×</button>}
              </div>
              <Row label={t.priority}>
                <span className="flex items-center gap-1">
                  <svg aria-hidden viewBox="0 0 16 16" className={`ml-2 size-4 shrink-0 fill-current ${FLAG[priority]}`}><path d="M3 1h1.5v1H13l-2 3.5 2 3.5H4.5v6H3z" /></svg>
                  <select value={priority} onChange={(e) => { setPriority(e.target.value as Priority); saveNow("priority", e.target.value); }} className={`${field} cursor-pointer appearance-none px-2 py-1.5`}>
                    {PRIORITIES.map((p) => <option key={p} value={p} className="bg-zinc-900">{t[`pr_${p}`]}</option>)}
                  </select>
                </span>
              </Row>
            </div>
            <textarea ref={description} rows={4} maxLength={20000} defaultValue={initial.description ?? ""} placeholder={t.addDescription} aria-label={t.description}
              onInput={(e) => {
                autoGrow(e.currentTarget);
                set("description", e.currentTarget.value);
                clearTimeout(timer.current);
                timer.current = setTimeout(() => void flush(), 800);
              }}
              onBlur={() => void flush()}
              className={`${field} -mx-2 min-h-28 resize-none overflow-hidden px-2 py-2 text-sm leading-relaxed`} />
            <Subtasks projectId={projectId} task={task} t={t} />
            {mayDelete && <form action={async () => { onClose(); await deleteProjectTask(projectId, task.id); }}><Submit className="text-xs text-red-600 hover:underline">{t.delete}</Submit></form>}
          </div>
          <Comments projectId={projectId} task={task} members={members} t={t} mayDelete={mayDelete} userId={userId} />
        </div>
      </div>
    </dialog>
  );
}

function Subtasks({ projectId, task, t }: { projectId: string; task: PTask; t: T }) {
  const [, start] = useTransition();
  const subs = [...(task.project_subtasks ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <div className="flex flex-col gap-1.5 border-t border-zinc-800 pt-4">
      <h3 className="flex items-center gap-2 text-xs font-semibold text-zinc-400">{t.subtasks}{subs.length > 0 && <span className="font-normal text-zinc-500">{subs.filter((s) => s.done).length}/{subs.length}</span>}</h3>
      {subs.map((s) => (
        <div key={s.id} className="group flex min-h-9 items-center gap-2 rounded-md px-2 text-sm hover:bg-zinc-900">
          <input type="checkbox" defaultChecked={s.done} aria-label={s.title} onChange={(e) => start(() => setSubtaskDone(projectId, s.id, e.target.checked))} className="size-4 accent-[#5560e8]" />
          <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${s.done ? "text-zinc-500 line-through" : ""}`}>{s.title}</span>
          <button type="button" aria-label={t.delete} onClick={() => start(() => deleteSubtask(projectId, s.id))} className="rounded px-2 py-1 text-zinc-500 opacity-0 hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">×</button>
        </div>
      ))}
      <form action={addSubtask.bind(null, projectId, task.id)} className="flex items-center gap-2 rounded-md px-2 hover:bg-zinc-900 focus-within:bg-zinc-900">
        <span aria-hidden className="w-4 text-center text-zinc-500">+</span>
        <input name="title" required placeholder={t.addSubtask} aria-label={t.addSubtask} className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent py-1.5 text-sm" />
        <Submit className="rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white">{t.add}</Submit>
      </form>
    </div>
  );
}

// On wide screens: its own column, the list scrolls and the comment box stays at the bottom. On a phone it simply follows the task.
function Comments({ projectId, task, members, t, mayDelete, userId }: { projectId: string; task: PTask; members: Member[]; t: T; mayDelete: boolean; userId: string }) {
  const [, start] = useTransition();
  const coms = [...(task.project_comments ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <aside className="flex min-w-0 flex-col border-t border-zinc-800 bg-zinc-900/40 md:min-h-0 md:border-l md:border-t-0">
      <h3 className="px-4 pt-4 text-xs font-semibold text-zinc-400">{t.comments}</h3>
      <div className="flex flex-col gap-2 p-4 md:min-h-0 md:flex-1 md:overflow-y-auto">
        {coms.map((c) => (
          <div key={c.id} className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-sm">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="min-w-0 truncate">{members.find((m) => m.id === c.created_by)?.label ?? "—"} · {fmtDateTime(c.created_at)}</span>
              {(mayDelete || c.created_by === userId) && <button type="button" aria-label={t.delete} onClick={() => start(() => deleteComment(projectId, c.id))} className="ml-auto px-1 text-red-600">×</button>}
            </div>
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{c.body}</p>
          </div>
        ))}
      </div>
      <form action={addComment.bind(null, projectId, task.id)} className="flex flex-col gap-2 border-t border-zinc-800 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <textarea name="body" required rows={2} placeholder={t.addComment} aria-label={t.addComment} className={`${box} text-sm`} />
        <Submit className="self-end rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent-hover">{t.addComment}</Submit>
      </form>
    </aside>
  );
}
