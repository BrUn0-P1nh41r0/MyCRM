"use server";

import { revalidatePath } from "next/cache";
import { STATUSES, salesPatch } from "@/lib/projects";
import { createClient } from "@/lib/supabase/server";

// Home, Calendar and My tasks show these tasks too.
const revalidate = () => ["/tasks", "/calendar", "/my-tasks", "/"].forEach((p) => revalidatePath(p));
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;

// Row-level security refuses with zero rows, not an error, so "no row" is a failure too.
export async function updateSalesTask(id: string, field: string, value: string) {
  const patch = salesPatch(field, value);
  if (!patch) return { error: true };
  const { description, ...rest } = patch;
  const row = field === "description" ? { notes: description } : rest;
  const { data, error } = await (await createClient()).from("tasks").update(row).eq("id", id).select("id").maybeSingle();
  revalidate();
  return { error: !!error || !data };
}

// done_at follows the status through a database trigger.
export async function moveSalesTask(id: string, status: string) {
  if (!(STATUSES as readonly string[]).includes(status)) return { error: true };
  const { data, error } = await (await createClient()).from("tasks").update({ status }).eq("id", id).select("id").maybeSingle();
  revalidate();
  return { error: !!error || !data };
}

export async function removeSalesTask(id: string) {
  await (await createClient()).from("tasks").delete().eq("id", id);
  revalidate();
}

export async function addSalesSubtask(taskId: string, f: FormData) {
  const title = text(f, "title");
  if (title) await (await createClient()).from("task_subtasks").insert({ task_id: taskId, title });
  revalidatePath("/tasks");
}

export async function setSalesSubtaskDone(id: string, done: boolean) {
  await (await createClient()).from("task_subtasks").update({ done }).eq("id", id);
  revalidatePath("/tasks");
}

export async function deleteSalesSubtask(id: string) {
  await (await createClient()).from("task_subtasks").delete().eq("id", id);
  revalidatePath("/tasks");
}

export async function addSalesComment(taskId: string, f: FormData) {
  const body = text(f, "body");
  if (body) await (await createClient()).from("task_comments").insert({ task_id: taskId, body });
  revalidatePath("/tasks");
}

export async function deleteSalesComment(id: string) {
  await (await createClient()).from("task_comments").delete().eq("id", id);
  revalidatePath("/tasks");
}
