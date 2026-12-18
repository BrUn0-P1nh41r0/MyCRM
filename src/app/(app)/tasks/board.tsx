"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { fmtDate } from "@/lib/dates";
import { PRIORITY_DOT, STATUSES, STATUS_DOT, type Status } from "@/lib/projects";
import type { Member, PTask } from "../projects/board";
import { TaskView, settleTaskEdits, type TaskActions } from "../projects/task-view";
import { addSalesComment, addSalesSubtask, deleteSalesComment, deleteSalesSubtask, moveSalesTask, removeSalesTask, setSalesSubtaskDone, updateSalesTask } from "./actions";

export type STask = PTask & { kind: string; deal: string | null; contact: string | null };
type Opt = { id: string; label: string };
type T = Record<string, string>;

const actions: TaskActions = {
  update: updateSalesTask, remove: removeSalesTask,
  addSubtask: addSalesSubtask, setSubtaskDone: setSalesSubtaskDone, deleteSubtask: deleteSalesSubtask,
  addComment: addSalesComment, deleteComment: deleteSalesComment,
};

export function TaskBoard({ tasks, deals, contacts, members, t, mayDelete, userId, today }: {
  tasks: STask[]; deals: Opt[]; contacts: Opt[]; members: Member[]; t: T; mayDelete: boolean; userId: string; today: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const lostError = useCallback(() => setError(true), []);
  useEffect(() => settleTaskEdits(tasks), [tasks]);
  const open = tasks.find((k) => k.id === openId);
  const order = STATUSES.flatMap((s) => tasks.filter((k) => k.status === s).map((k) => k.id));
  const at = openId ? order.indexOf(openId) : -1;
  const move = (id: string, status: Status) => start(async () => setError((await moveSalesTask(id, status)).error));

  return (
    <>
      {error && <p role="alert" className="text-red-600">{t.projectError}</p>}
      <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 ${pending ? "opacity-60" : ""}`}>
        {STATUSES.map((status) => {
          const list = tasks.filter((k) => k.status === status);
          return (
            <section key={status} aria-label={t[`ps_${status}`]} onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); if (tasks.some((k) => k.id === id && k.status !== status)) move(id, status); }}
              className="flex min-w-0 flex-col rounded-xl border border-zinc-800 bg-zinc-900/50 p-2 sm:max-h-[max(24rem,calc(100dvh-14rem))]">
              <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
                <span className={`size-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden />{t[`ps_${status}`]}
                <span className="ml-auto text-xs font-normal text-zinc-500">{list.length}</span>
              </h2>
              <ul className="flex min-h-8 flex-col gap-1.5 overflow-y-auto">
                {list.map((k) => {
                  const subs = k.project_subtasks ?? [], coms = k.project_comments ?? [];
                  return (
                    <li key={k.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", k.id)}
                      className="cursor-grab rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-sm hover:border-zinc-600">
                      <button type="button" onClick={() => setOpenId(k.id)} className="block w-full text-left">
                        <div className="flex items-start gap-2">
                          <span className={`mt-1.5 size-2 shrink-0 rounded-full ${PRIORITY_DOT[k.priority]}`} title={t[`pr_${k.priority}`]} />
                          <span className={`min-w-0 font-medium [overflow-wrap:anywhere] ${status === "done" ? "text-zinc-500 line-through" : ""}`}>{k.title}</span>
                        </div>
                        <div className="mt-0.5 flex flex-col gap-0.5 pl-4 text-xs text-zinc-500">
                          <span className="flex flex-wrap gap-x-2">
                            <span>{t[k.kind]}</span>
                            <span className={k.due_date! < today && status !== "done" ? "text-red-600" : ""}>{fmtDate(k.due_date!)}{k.due_time ? ` ${k.due_time}` : ""}</span>
                            {subs.length > 0 && <span>✓ {subs.filter((x) => x.done).length}/{subs.length}</span>}
                            {coms.length > 0 && <span>💬 {coms.length}</span>}
                          </span>
                          {k.deal && <span className="[overflow-wrap:anywhere]">{t.deal}: <span className="text-zinc-200">{k.deal}</span></span>}
                          {k.contact && <span className="[overflow-wrap:anywhere]">{k.contact}</span>}
                        </div>
                      </button>
                      <select aria-label={`${t.moveTo}: ${k.title}`} value={k.status} onChange={(e) => move(k.id, e.target.value as Status)}
                        className="-ml-1 mt-1 w-full rounded border border-transparent bg-transparent px-1 py-0 text-[11px] text-zinc-500 hover:border-zinc-700">
                        {STATUSES.map((s) => <option key={s} value={s}>{t[`ps_${s}`]}</option>)}
                      </select>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {open && (
        <TaskView key={open.id} actions={actions} sales={{ deals, contacts }} parent={open.deal ?? t.tasks}
          prevId={at > 0 ? order[at - 1] : undefined} nextId={at >= 0 ? order[at + 1] : undefined} onOpen={setOpenId}
          task={open} members={members} t={t} mayDelete={mayDelete} userId={userId}
          onClose={() => setOpenId(null)} onStatus={(s) => move(open.id, s)} onLostError={lostError} />
      )}
    </>
  );
}
