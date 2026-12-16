export const STATUSES = ["todo", "in_progress", "in_review", "done"] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_DOT: Record<Priority, string> = { low: "bg-zinc-500", medium: "bg-sky-400", high: "bg-amber-400", urgent: "bg-red-400" };
export const STATUS_DOT: Record<Status, string> = { todo: "bg-zinc-400", in_progress: "bg-sky-400", in_review: "bg-amber-400", done: "bg-green-400" };

// One edited field of a task, checked and in the shape the database wants; null means "refuse".
// Status is not here: it changes through moveProjectTask, which also places the card in its new column.
export function taskPatch(field: string, value: string): Record<string, string | null> | null {
  const v = value.trim();
  switch (field) {
    case "title": return v && v.length <= 300 ? { title: v } : null;
    case "description": return v.length <= 20000 ? { description: v || null } : null;
    case "priority": return (PRIORITIES as readonly string[]).includes(v) ? { priority: v } : null;
    case "due_date": return !v || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v))) ? { due_date: v || null } : null;
    case "assignee_id": return !v || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v) ? { assignee_id: v || null } : null;
    default: return null;
  }
}
