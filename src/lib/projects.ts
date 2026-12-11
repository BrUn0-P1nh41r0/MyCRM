export const STATUSES = ["todo", "in_progress", "in_review", "done"] as const;
export const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_DOT: Record<Priority, string> = { low: "bg-zinc-500", medium: "bg-sky-400", high: "bg-amber-400", urgent: "bg-red-400" };
export const STATUS_DOT: Record<Status, string> = { todo: "bg-zinc-400", in_progress: "bg-sky-400", in_review: "bg-amber-400", done: "bg-green-400" };
