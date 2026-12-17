"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { fmtDate, fmtDateTime } from "@/lib/dates";
import { KINDS, PRIORITIES, STATUSES, applyEdits, dropEdit, noteEdit, salesPatch, settleEdits, splitTags, taskPatch, type Patch, type Priority, type Status, type TaskEdits } from "@/lib/projects";
import type { Activity, Comment, Member, PTask } from "./board";
import { Submit } from "@/app/(app)/submit";

type T = Record<string, string>;
// What the pop-up does to the database. Projects and Tasks pass their own.
export type TaskActions = {
  update: (id: string, field: string, value: string) => Promise<{ error: boolean }>;
  remove: (id: string) => Promise<void>;
  addSubtask: (taskId: string, f: FormData) => Promise<void>;
  setSubtaskDone: (id: string, done: boolean) => Promise<void>;
  deleteSubtask: (id: string) => Promise<void>;
  addComment: (taskId: string, f: FormData) => Promise<void>;
  deleteComment: (id: string) => Promise<void>;
};
type Opt = { id: string; label: string };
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
function useSaver(update: TaskActions["update"], check: Patch, task: PTask, onLostError: () => void) {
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
      try { ok = !(await update(taskId, name, value)).error; } catch {}
      if (ok) failed.delete(name); else failed.set(name, value);
    }
    failed.forEach((value, name) => pending.current.set(name, value));
    running.current = false;
    setState(failed.size ? "error" : "saved");
    if (failed.size && !mounted.current) {
      failed.forEach((value, name) => { const edits = unsettled.get(taskId); if (edits) dropEdit(edits, name, value, check); });
      onLostError();
    }
  }, [update, check, taskId, onLostError]);

  // Closing the pop-up (Esc, X, click outside) removes it without a blur, so whatever is still unsent goes now.
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; void flush(); };
  }, [flush]);

  const set = (name: string, value: string) => {
    let edits = unsettled.get(taskId);
    if (!edits) unsettled.set(taskId, (edits = new Map()));
    noteEdit(edits, task, name, value, check);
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

// A date in European format; the native picker lies invisible on top of it, and becomes visible for keyboard users.
function DateField({ value, label, t, clearLabel, onChange }: { value: string; label: string; t: T; clearLabel?: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-1">
      <div className="min-w-0 flex-1">
        <Row label={label}>
          <span className="relative block rounded-md border border-transparent px-2 py-1.5 hover:border-zinc-700">
            <span className={value ? "" : "text-zinc-500"}>{value ? fmtDate(value) : t.empty}</span>
            <input type="date" value={value} aria-label={label}
              onClick={(e) => { try { e.currentTarget.showPicker(); } catch {} }}
              onChange={(e) => onChange(e.target.value)}
              className="absolute inset-0 w-full cursor-pointer rounded-md bg-zinc-950 px-2 opacity-0 focus-visible:opacity-100" />
          </span>
        </Row>
      </div>
      {value && clearLabel && <button type="button" aria-label={clearLabel} onClick={() => onChange("")} className="grid size-9 place-items-center rounded-md text-zinc-500 hover:bg-zinc-800">×</button>}
    </div>
  );
}

// Render with key={task.id}: the fields are uncontrolled, so a refresh of the page never overwrites what is being typed.
// With `sales` it is a task from the Tasks page: kind, time, deal and contact instead of assignee, start date and tags.
export function TaskView({ actions, parent, sales, task, members, t, mayDelete, userId, prevId, nextId, onOpen, onClose, onStatus, onLostError }: {
  actions: TaskActions; parent: string; sales?: { deals: Opt[]; contacts: Opt[] }; task: PTask; members: Member[]; t: T; mayDelete: boolean; userId: string;
  prevId?: string; nextId?: string; onOpen: (id: string) => void; onClose: () => void; onStatus: (s: Status) => void; onLostError: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLTextAreaElement>(null);
  const description = useRef<HTMLTextAreaElement>(null);
  const [initial] = useState(() => applyEdits(task, unsettled.get(task.id)));
  const lastTitle = useRef(initial.title);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [due, setDue] = useState(initial.due_date ?? "");
  const [startDate, setStartDate] = useState(initial.start_date ?? "");
  const [dateError, setDateError] = useState(false);
  const [priority, setPriority] = useState(initial.priority);
  const { state, set, flush } = useSaver(actions.update, sales ? salesPatch : taskPatch, task, onLostError);

  useLayoutEffect(() => {
    dialog.current?.showModal();
    autoGrow(title.current);
    autoGrow(description.current);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const saveNow = (name: string, value: string) => { set(name, value); void flush(); };
  function changeDate(name: "start_date" | "due_date", v: string) {
    if (v && !/^20\d\d-/.test(v)) { (name === "due_date" ? setDue : setStartDate)(v); return; } // a year still being typed
    if (!v && name === "due_date" && sales) return; // a sales task always has a date
    const [from, to] = name === "start_date" ? [v, due] : [startDate, v];
    if (from && to && from > to) { setDateError(true); return; }
    setDateError(false);
    (name === "due_date" ? setDue : setStartDate)(v);
    saveNow(name, v);
  }
  const select = `${field} cursor-pointer appearance-none truncate px-2 py-1.5`;

  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => { if (e.target === dialog.current) onClose(); }} aria-label={task.title}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-zinc-950 p-0 text-zinc-100 backdrop:bg-black/50 backdrop:backdrop-blur-[2px] sm:m-auto sm:h-[min(52rem,92dvh)] sm:w-[min(76rem,calc(100vw-2rem))] sm:rounded-xl sm:border sm:border-zinc-800">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 border-b border-zinc-800 px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <span className="min-w-0 truncate text-sm text-zinc-400">{parent} <span aria-hidden className="text-zinc-500">/</span> <span className="text-zinc-100">{task.title}</span></span>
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
              {sales ? (
                <>
                  <Row label={t.kindLabel}>
                    <select defaultValue={initial.kind} onChange={(e) => saveNow("kind", e.target.value)} className={select}>
                      {KINDS.map((k) => <option key={k} value={k} className="bg-zinc-900">{t[k]}</option>)}
                    </select>
                  </Row>
                  <DateField value={due} label={t.dates} t={t} onChange={(v) => changeDate("due_date", v)} />
                  <Row label={t.dueTime}>
                    <input type="time" defaultValue={initial.due_time ?? ""} onChange={(e) => saveNow("due_time", e.target.value)} className={`${field} px-2 py-1.5`} />
                  </Row>
                  <Row label={t.deal}>
                    <select defaultValue={initial.deal_id ?? ""} onChange={(e) => saveNow("deal_id", e.target.value)} className={select}>
                      <option value="" className="bg-zinc-900">{t.empty}</option>
                      {sales.deals.map((d) => <option key={d.id} value={d.id} className="bg-zinc-900">{d.label}</option>)}
                    </select>
                  </Row>
                  <Row label={t.contact}>
                    <select defaultValue={initial.contact_id ?? ""} onChange={(e) => saveNow("contact_id", e.target.value)} className={select}>
                      <option value="" className="bg-zinc-900">{t.empty}</option>
                      {sales.contacts.map((c) => <option key={c.id} value={c.id} className="bg-zinc-900">{c.label}</option>)}
                    </select>
                  </Row>
                </>
              ) : (
                <>
                  <Row label={t.assignee}>
                    <select defaultValue={initial.assignee_id ?? ""} onChange={(e) => saveNow("assignee_id", e.target.value)} className={select}>
                      <option value="" className="bg-zinc-900">{t.unassigned}</option>
                      {members.map((m) => <option key={m.id} value={m.id} className="bg-zinc-900">{m.label}</option>)}
                    </select>
                  </Row>
                  <DateField value={startDate} label={t.startDate} t={t} clearLabel={t.clearStartDate} onChange={(v) => changeDate("start_date", v)} />
                  <DateField value={due} label={t.dates} t={t} clearLabel={t.clearDate} onChange={(v) => changeDate("due_date", v)} />
                  {dateError && <p role="alert" className="px-2 text-xs text-red-600">{t.startAfterDue}</p>}
                </>
              )}
              <Row label={t.priority}>
                <span className="flex items-center gap-1">
                  <svg aria-hidden viewBox="0 0 16 16" className={`ml-2 size-4 shrink-0 fill-current ${FLAG[priority]}`}><path d="M3 1h1.5v1H13l-2 3.5 2 3.5H4.5v6H3z" /></svg>
                  <select value={priority} onChange={(e) => { setPriority(e.target.value as Priority); saveNow("priority", e.target.value); }} className={`${field} cursor-pointer appearance-none px-2 py-1.5`}>
                    {PRIORITIES.map((p) => <option key={p} value={p} className="bg-zinc-900">{t[`pr_${p}`]}</option>)}
                  </select>
                </span>
              </Row>
              {!sales && (
                <Row label={t.tags}>
                  <input defaultValue={initial.tags} placeholder={t.tagsPlaceholder} maxLength={900}
                    onInput={(e) => set("tags", e.currentTarget.value)} onBlur={(e) => { e.currentTarget.value = splitTags(e.currentTarget.value).join(", "); void flush(); }}
                    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                    className={`${field} min-w-0 px-2 py-1.5`} />
                </Row>
              )}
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
            <Subtasks actions={actions} task={task} t={t} mayDelete={mayDelete} />
            {mayDelete && <form action={async () => { onClose(); await actions.remove(task.id); }}><Submit className="text-xs text-red-600 hover:underline">{t.delete}</Submit></form>}
          </div>
          <Comments actions={actions} task={task} members={members} t={t} mayDelete={mayDelete} userId={userId} />
        </div>
      </div>
    </dialog>
  );
}

function Subtasks({ actions, task, t, mayDelete }: { actions: TaskActions; task: PTask; t: T; mayDelete: boolean }) {
  const [, start] = useTransition();
  const subs = [...(task.project_subtasks ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <div className="flex flex-col gap-1.5 border-t border-zinc-800 pt-4">
      <h3 className="flex items-center gap-2 text-xs font-semibold text-zinc-400">{t.subtasks}{subs.length > 0 && <span className="font-normal text-zinc-500">{subs.filter((s) => s.done).length}/{subs.length}</span>}</h3>
      {subs.map((s) => (
        <div key={s.id} className="group flex min-h-9 items-center gap-2 rounded-md px-2 text-sm hover:bg-zinc-900">
          <input type="checkbox" defaultChecked={s.done} aria-label={s.title} onChange={(e) => start(() => actions.setSubtaskDone(s.id, e.target.checked))} className="size-4 accent-[#5560e8]" />
          <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${s.done ? "text-zinc-500 line-through" : ""}`}>{s.title}</span>
          {mayDelete && <button type="button" aria-label={t.delete} onClick={() => start(() => actions.deleteSubtask(s.id))} className="rounded px-2 py-1 text-zinc-500 opacity-0 hover:text-red-600 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">×</button>}
        </div>
      ))}
      <form action={actions.addSubtask.bind(null, task.id)} className="flex items-center gap-2 rounded-md px-2 hover:bg-zinc-900 focus-within:bg-zinc-900">
        <span aria-hidden className="w-4 text-center text-zinc-500">+</span>
        <input name="title" required placeholder={t.addSubtask} aria-label={t.addSubtask} className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent py-1.5 text-sm" />
        <Submit className="rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white">{t.add}</Submit>
      </form>
    </div>
  );
}

function activityText(a: Activity, t: T, members: Member[], userId: string) {
  const who = a.created_by === userId ? t.you : members.find((m) => m.id === a.created_by)?.label ?? t.someone;
  const label: T = { title: t.actTitle, status: t.statusLabel, priority: t.priority, start_date: t.startDate, due_date: t.dates, assignee_id: t.assignee, tags: t.tags };
  let value = a.value;
  if (value && a.field === "status") value = t[`ps_${value}`] ?? value;
  else if (value && a.field === "priority") value = t[`pr_${value}`] ?? value;
  else if (value && (a.field === "start_date" || a.field === "due_date")) value = fmtDate(value);
  else if (value && a.field === "assignee_id") value = members.find((m) => m.id === value)?.label ?? t.someone;
  return `${who} · ${label[a.field] ?? a.field}: ${value ?? t.empty}`;
}

// On wide screens: its own column, the list scrolls and the comment box stays at the bottom. On a phone it simply follows the task.
function Comments({ actions, task, members, t, mayDelete, userId }: { actions: TaskActions; task: PTask; members: Member[]; t: T; mayDelete: boolean; userId: string }) {
  const [, start] = useTransition();
  const items = [
    ...(task.project_comments ?? []).map((c) => ({ at: c.created_at, comment: c as Comment, activity: null })),
    ...(task.project_task_activity ?? []).map((a) => ({ at: a.created_at, comment: null, activity: a })),
  ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return (
    <aside className="flex min-w-0 flex-col border-t border-zinc-800 bg-zinc-900/40 md:min-h-0 md:border-l md:border-t-0">
      <h3 className="px-4 pt-4 text-xs font-semibold text-zinc-400">{t.comments}</h3>
      <div className="flex flex-col gap-2 p-4 md:min-h-0 md:flex-1 md:overflow-y-auto">
        {items.map(({ comment: c, activity: a }) => c ? (
          <div key={c.id} className="rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-2 text-sm">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="min-w-0 truncate">{members.find((m) => m.id === c.created_by)?.label ?? "—"} · {fmtDateTime(c.created_at)}</span>
              {(mayDelete || c.created_by === userId) && <button type="button" aria-label={t.delete} onClick={() => start(() => actions.deleteComment(c.id))} className="ml-auto px-1 text-red-600">×</button>}
            </div>
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{c.body}</p>
          </div>
        ) : a && (
          <p key={a.id} data-activity className="px-2.5 text-xs text-zinc-500 [overflow-wrap:anywhere]">{activityText(a, t, members, userId)} · {fmtDateTime(a.created_at)}</p>
        ))}
      </div>
      <form action={actions.addComment.bind(null, task.id)} className="flex flex-col gap-2 border-t border-zinc-800 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <textarea name="body" required rows={2} placeholder={t.addComment} aria-label={t.addComment} className={`${box} text-sm`} />
        <Submit className="self-end rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white hover:bg-accent-hover">{t.addComment}</Submit>
      </form>
    </aside>
  );
}
