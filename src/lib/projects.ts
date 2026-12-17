export const STATUSES = ["todo", "in_progress", "in_review", "done"] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_DOT: Record<Priority, string> = { low: "bg-zinc-500", medium: "bg-sky-400", high: "bg-amber-400", urgent: "bg-red-400" };
export const STATUS_DOT: Record<Status, string> = { todo: "bg-zinc-400", in_progress: "bg-sky-400", in_review: "bg-amber-400", done: "bg-green-400" };

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v));
const isId = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

// Tags are edited as one comma-separated text and stored as an array.
export const splitTags = (v: string) => {
  const seen = new Map<string, string>();
  for (const raw of v.split(",")) { const tag = raw.trim(); if (tag && !seen.has(tag.toLowerCase())) seen.set(tag.toLowerCase(), tag); }
  return [...seen.values()];
};

// One edited field of a task, checked; null means "refuse". Values stay text (tags joined) so edits can be compared; the action turns them into columns.
// Status is not here: it changes through moveProjectTask, which also places the card in its new column.
export type Patch = (field: string, value: string) => Record<string, string | null> | null;
export function taskPatch(field: string, value: string): Record<string, string | null> | null {
  const v = value.trim();
  switch (field) {
    case "title": return v && v.length <= 300 ? { title: v } : null;
    case "description": return v.length <= 20000 ? { description: v || null } : null;
    case "priority": return (PRIORITIES as readonly string[]).includes(v) ? { priority: v } : null;
    case "start_date": case "due_date": return !v || isDate(v) ? { [field]: v || null } : null;
    case "assignee_id": return !v || isId(v) ? { assignee_id: v || null } : null;
    case "tags": { const tags = splitTags(v); return tags.length <= 20 && tags.every((x) => x.length <= 40) ? { tags: tags.join(", ") } : null; }
    default: return null;
  }
}

export const KINDS = ["task", "call", "meeting", "email"] as const;

// The same for a sales task: it always has a date, and has a kind, a time, a deal and a contact instead of an assignee.
export function salesPatch(field: string, value: string): Record<string, string | null> | null {
  const v = value.trim();
  switch (field) {
    case "title": case "description": case "priority": return taskPatch(field, value);
    case "due_date": return isDate(v) ? { due_date: v } : null;
    case "due_time": return !v || /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? { due_time: v || null } : null;
    case "kind": return (KINDS as readonly string[]).includes(v) ? { kind: v } : null;
    case "deal_id": case "contact_id": return !v || isId(v) ? { [field]: v || null } : null;
    default: return null;
  }
}

// Edits made in the task pop-up that the page props may not show yet. `older` holds the values the props can still have meanwhile; anything else is someone else's change and wins.
export type TaskEdits = Map<string, { value: string | null; older: Set<string | null> }>;
type Fields = Record<string, unknown>;

export function noteEdit(edits: TaskEdits, task: Fields, field: string, raw: string, check: Patch = taskPatch) {
  const patch = check(field, raw);
  if (!patch) return;
  const e = edits.get(field);
  edits.set(field, { value: patch[field], older: e ? e.older.add(e.value) : new Set([task[field] as string | null]) });
}

export function applyEdits<T extends object>(task: T, edits: TaskEdits | undefined): T {
  const out = { ...task } as Fields;
  edits?.forEach((e, field) => { if (e.older.has(out[field] as string | null)) out[field] = e.value; });
  return out as T;
}

export function settleEdits(edits: TaskEdits, task: Fields) {
  edits.forEach((e, field) => { const now = task[field] as string | null; if (now === e.value || !e.older.has(now)) edits.delete(field); });
}

export function dropEdit(edits: TaskEdits, field: string, raw: string, check: Patch = taskPatch) {
  if (edits.get(field)?.value === check(field, raw)?.[field]) edits.delete(field);
}

// Board filters. `due` is one of: overdue, week (today and the next 6 days), none; `assignee` is a member id or "none". Empty means "any".
export type TaskFilters = { assignee: string; priority: string; due: string };
export const NO_FILTERS: TaskFilters = { assignee: "", priority: "", due: "" };

export function matchesFilters(k: { assignee_id: string | null; priority: string; due_date: string | null; status: string }, f: TaskFilters, today: string) {
  if (f.assignee && (k.assignee_id ?? "none") !== f.assignee) return false;
  if (f.priority && k.priority !== f.priority) return false;
  if (f.due === "none") return !k.due_date;
  if (f.due === "overdue") return !!k.due_date && k.due_date < today && k.status !== "done";
  if (f.due === "week") {
    const end = new Date(Date.parse(today) + 6 * 864e5).toISOString().slice(0, 10);
    return !!k.due_date && k.due_date >= today && k.due_date <= end;
  }
  return true;
}
