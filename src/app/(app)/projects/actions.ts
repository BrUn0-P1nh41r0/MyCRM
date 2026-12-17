"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { PRIORITIES, STATUSES, splitTags, taskPatch } from "@/lib/projects";
import { createClient } from "@/lib/supabase/server";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;
const oneOf = <T extends string>(list: readonly T[], v: unknown, d: T) => (list.includes(v as T) ? (v as T) : d);

// Internal projects have no client company.
const projectFields = (f: FormData) => {
  const internal = f.get("internal") === "on";
  return { name: text(f, "name"), description: text(f, "description"), internal, company_id: internal ? null : text(f, "company_id"), deal_id: text(f, "deal_id") };
};

export async function createProject(f: FormData) {
  const row = projectFields(f);
  if (!row.name) redirect("/projects?error=1");
  const { data, error } = await (await createClient()).from("projects").insert(row).select("id").single();
  redirect(error ? "/projects?error=1" : `/projects/${data.id}`);
}

export async function updateProject(id: string, f: FormData) {
  const row = projectFields(f);
  const { error } = row.name ? await (await createClient()).from("projects").update(row).eq("id", id) : { error: true };
  redirect(error ? `/projects/${id}?error=1` : `/projects/${id}`);
}

export async function deleteProject(id: string) {
  await (await createClient()).from("projects").delete().eq("id", id);
  redirect("/projects");
}

const taskFields = (f: FormData) => ({
  title: text(f, "title"), description: text(f, "description"), status: oneOf(STATUSES, f.get("status"), "todo"),
  priority: oneOf(PRIORITIES, f.get("priority"), "medium"), due_date: text(f, "due_date"), assignee_id: text(f, "assignee_id"),
});

export async function createProjectTask(projectId: string, f: FormData) {
  const row = taskFields(f);
  const { error } = row.title ? await (await createClient()).from("project_tasks").insert({ ...row, project_id: projectId }) : { error: true };
  redirect(error ? `/projects/${projectId}?error=1` : `/projects/${projectId}`);
}

// Saves one field from the open task (no redirect, the pop-up stays open). Row-level security refuses with zero rows, not an error, so "no row" is a failure too.
export async function updateTaskField(projectId: string, id: string, field: string, value: string) {
  const patch = taskPatch(field, value);
  if (!patch) return { error: true };
  const row = field === "tags" ? { tags: splitTags(value) } : patch;
  const { data, error } = await (await createClient()).from("project_tasks").update(row).eq("id", id).select("id").maybeSingle();
  revalidatePath(`/projects/${projectId}`);
  return { error: !!error || !data };
}

// Puts the task in a column just before `beforeId` (or at the end). Its position is the average of its new neighbours, read fresh from the database.
// shortcut: halving runs out of precision after ~50 moves into the same gap; fine for a board, renumber the column if it ever matters.
export async function moveProjectTask(projectId: string, id: string, status: string, beforeId: string | null = null) {
  const supabase = await createClient();
  const st = oneOf(STATUSES, status, "todo");
  const { data: col } = await supabase.from("project_tasks").select("id,position").eq("project_id", projectId).eq("status", st).neq("id", id).order("position").order("id");
  const at = beforeId ? (col ?? []).findIndex((k) => k.id === beforeId) : -1;
  const next = at >= 0 ? col![at].position : undefined;
  const prev = (at >= 0 ? col![at - 1] : col?.[col.length - 1])?.position;
  const position = prev === undefined ? (next === undefined ? Date.now() : next - 1000) : next === undefined ? prev + 1000 : (prev + next) / 2;
  const { error } = await supabase.from("project_tasks").update({ status: st, position }).eq("id", id);
  revalidatePath(`/projects/${projectId}`);
  return { error: !!error };
}

export async function deleteProjectTask(projectId: string, id: string) {
  await (await createClient()).from("project_tasks").delete().eq("id", id);
  redirect(`/projects/${projectId}`);
}

// Subtasks and comments stay on the page (no redirect), so the open task panel is not closed.
export async function addSubtask(projectId: string, taskId: string, f: FormData) {
  const title = text(f, "title");
  if (title) await (await createClient()).from("project_subtasks").insert({ task_id: taskId, title });
  revalidatePath(`/projects/${projectId}`);
}

export async function setSubtaskDone(projectId: string, id: string, done: boolean) {
  await (await createClient()).from("project_subtasks").update({ done }).eq("id", id);
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteSubtask(projectId: string, id: string) {
  await (await createClient()).from("project_subtasks").delete().eq("id", id);
  revalidatePath(`/projects/${projectId}`);
}

export async function addComment(projectId: string, taskId: string, f: FormData) {
  const body = text(f, "body");
  if (body) await (await createClient()).from("project_comments").insert({ task_id: taskId, body });
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteComment(projectId: string, id: string) {
  await (await createClient()).from("project_comments").delete().eq("id", id);
  revalidatePath(`/projects/${projectId}`);
}
