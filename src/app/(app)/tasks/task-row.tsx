import { fmtDate } from "@/lib/dates";
import Link from "next/link";
import { deleteTask, setTaskDone } from "../actions";
import { Submit } from "@/app/(app)/submit";

export type TaskItem = {
  id: string; title: string; kind: string; due_date: string; due_time: string | null; done: boolean;
  contact: { id: string; full_name: string } | null; deal: { id: string; title: string } | null;
};

export function TaskRow({ task: k, t, overdue, mayDelete }: { task: TaskItem; t: Record<string, string>; overdue?: boolean; mayDelete?: boolean }) {
  return (
    <li className="flex flex-wrap items-center gap-3 py-2">
      <form action={setTaskDone.bind(null, k.id, !k.done)}>
        <Submit className="rounded border px-2 py-1 text-sm">{k.done ? t.reopen : t.markDone}</Submit>
      </form>
      <div className="flex-1">
        <div className={k.done ? "line-through opacity-60" : "font-medium"}>{k.title}</div>
        <div className={`text-xs ${overdue ? "text-red-600" : "text-zinc-500"}`}>
          {t[k.kind]} · {fmtDate(k.due_date)}{k.due_time ? ` ${k.due_time.slice(0, 5)}` : ""}
          {k.contact && <> · <Link href={`/contacts/${k.contact.id}`}>{k.contact.full_name}</Link></>}
          {k.deal && <> · {t.deal}: <Link href={`/deals/${k.deal.id}`} className="text-zinc-200 underline-offset-2 hover:underline">{k.deal.title}</Link></>}
        </div>
      </div>
      {mayDelete && <form action={deleteTask.bind(null, k.id)}>
        <Submit className="text-sm text-red-600" aria-label={`${t.delete}: ${k.title}`}>{t.delete}</Submit>
      </form>}
    </li>
  );
}
