"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cleanNif, isValidNif } from "@/lib/nif";
import { parseContactsCsv } from "@/lib/csv";
import { STAGES, WON_STAGES, type Stage } from "@/lib/pipeline";
import { runEnter } from "@/lib/automations-run";
import { createClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/paged";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;

export async function createCompany(_: unknown, f: FormData) {
  // Echo the input back: React resets the form after an action, which would wipe it on error.
  const values = Object.fromEntries(["name", "nif", "email", "phone", "website", "country", "address"].map((k) => [k, String(f.get(k) ?? "")]));
  const nif = cleanNif(String(f.get("nif") ?? ""));
  const country = (text(f, "country") ?? "PT").toUpperCase();
  if (nif && country === "PT" && !isValidNif(nif)) return { error: "invalidNif" as const, values };
  const { data, error } = await (await createClient())
    .from("companies")
    .insert({ name: text(f, "name"), nif, country, email: text(f, "email"), phone: text(f, "phone"), website: text(f, "website"), address: text(f, "address") })
    .select("id").single();
  if (error) return { error: "invalidNif" as const, values }; // unique NIF or bad data
  redirect(`/companies/${data.id}`);
}

export async function deleteCompany(id: string) {
  await (await createClient()).from("companies").delete().eq("id", id);
  redirect("/companies");
}

export async function createContact(f: FormData) {
  const { data, error } = await (await createClient())
    .from("contacts")
    .insert({ full_name: text(f, "full_name"), email: text(f, "email")?.toLowerCase() ?? null, phone: text(f, "phone"), job_title: text(f, "job_title"), source: text(f, "source"), company_id: text(f, "company_id") })
    .select("id").single();
  if (error) redirect("/contacts?error=1"); // duplicate email or bad data
  redirect(`/contacts/${data.id}`);
}

export async function updateContact(id: string, f: FormData) {
  const consent = f.get("legal_basis") === "consent";
  await (await createClient()).from("contacts").update({
    full_name: text(f, "full_name"), email: text(f, "email")?.toLowerCase() ?? null, phone: text(f, "phone"),
    job_title: text(f, "job_title"), source: text(f, "source"), company_id: text(f, "company_id"),
    legal_basis: String(f.get("legal_basis")), consent_source: text(f, "consent_source"),
    consent_at: consent ? text(f, "consent_at") : null,
  }).eq("id", id);
  revalidatePath(`/contacts/${id}`);
}

// GDPR erasure: cascades remove the person's interactions and tag links.
export async function deleteContact(id: string) {
  await (await createClient()).from("contacts").delete().eq("id", id);
  redirect("/contacts");
}

export async function addInteraction(id: string, f: FormData) {
  const body = text(f, "body");
  if (body) await (await createClient()).from("interactions").insert({ contact_id: id, kind: String(f.get("kind")), body });
  revalidatePath(`/contacts/${id}`);
}

// Called when the user opens a WhatsApp chat from the CRM. It records that a chat was started, not what was said.
export async function logWhatsAppStart(id: string, body: string) {
  await (await createClient()).from("interactions").insert({ contact_id: id, kind: "whatsapp", direction: "out", body });
  revalidatePath(`/contacts/${id}`);
}

export async function addTag(id: string, f: FormData) {
  const name = text(f, "tag");
  if (!name) return;
  const supabase = await createClient();
  let { data: tag } = await supabase.from("tags").select("id").ilike("name", name.replace(/[%_\\]/g, "\\$&")).maybeSingle();
  if (!tag) ({ data: tag } = await supabase.from("tags").insert({ name }).select("id").single());
  if (tag) await supabase.from("contact_tags").upsert({ contact_id: id, tag_id: tag.id });
  revalidatePath(`/contacts/${id}`);
}

export async function removeTag(id: string, tagId: string) {
  await (await createClient()).from("contact_tags").delete().eq("contact_id", id).eq("tag_id", tagId);
  revalidatePath(`/contacts/${id}`);
}

export async function importContacts(_: unknown, f: FormData) {
  const file = f.get("file");
  if (!(file instanceof File) || !file.size) return { error: true };
  const supabase = await createClient();
  const rows = parseContactsCsv(await file.text());
  const companies = await allRows((a, b) => supabase.from("companies").select("id,name").order("id").range(a, b));
  const byName = new Map(companies.map((c) => [c.name.toLowerCase(), c.id]));
  const existing = await allRows((a, b) => supabase.from("contacts").select("id,email").not("email", "is", null).order("id").range(a, b));
  const byEmail = new Map(existing.map((c) => [c.email!.toLowerCase(), c.id]));
  let created = 0, updated = 0, skipped = 0;
  const fresh: Record<string, unknown>[] = [];
  for (const r of rows) {
    if (!r.full_name) { skipped++; continue; }
    const email = r.email.toLowerCase() || null;
    const values = { full_name: r.full_name, email, phone: r.phone || null, job_title: r.job_title || null, source: r.source || null, company_id: byName.get(r.company.toLowerCase()) ?? null };
    const id = email ? byEmail.get(email) : undefined;
    if (id === "new") { skipped++; continue; } // same email twice in the file
    if (id) {
      const { error } = await supabase.from("contacts").update(values).eq("id", id);
      if (error) skipped++; else updated++;
    } else {
      if (email) byEmail.set(email, "new");
      fresh.push(values);
    }
  }
  // New rows go in chunks; if a chunk is refused, retry its rows one by one so one bad row costs only itself.
  for (let i = 0; i < fresh.length; i += 200) {
    const chunk = fresh.slice(i, i + 200);
    const { error } = await supabase.from("contacts").insert(chunk);
    if (!error) { created += chunk.length; continue; }
    for (const v of chunk) {
      const { error: e } = await supabase.from("contacts").insert(v);
      if (e) skipped++; else created++;
    }
  }
  revalidatePath("/contacts");
  return { created, updated, skipped };
}

// "1.234,50" and "1234.50" both work; anything invalid or negative becomes 0.
const money = (f: FormData, k: string) => {
  const raw = String(f.get(k) ?? "").trim().replace(/\s/g, "");
  // With a comma, dots are thousands separators ("1.500,50"); without one, the dot is the decimal point.
  const n = Number(raw.includes(",") ? raw.replace(/\./g, "").replace(",", ".") : raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const dealFields = (f: FormData) => ({
  title: text(f, "title"), contact_id: text(f, "contact_id"), company_id: text(f, "company_id"),
  value_once: money(f, "value_once"), value_monthly: money(f, "value_monthly"), expected_close: text(f, "expected_close"),
});

export async function createDeal(f: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.from("deals").insert(dealFields(f)).select("id").single();
  if (error) redirect("/pipeline?error=1");
  await runEnter(supabase, data.id).catch(() => {}); // a new deal "enters" its first stage
  redirect(`/deals/${data.id}`);
}

// Single place that changes a deal's stage, so closed_at and lost_reason stay consistent.
async function setStage(id: string, stage: Stage, reason: string | null) {
  if (!STAGES.includes(stage)) return { error: "invalid" as const };
  if (stage === "lost" && !reason?.trim()) return { error: "lostReasonRequired" as const };
  const supabase = await createClient();
  const { data: cur } = await supabase.from("deals").select("stage,closed_at").eq("id", id).single();
  // Won date survives won -> in production -> delivered, so reports can date a win; anything else stamps or clears it.
  const wasWon = !!cur && WON_STAGES.includes(cur.stage as Stage);
  const closed_at = stage === "lost" ? new Date().toISOString() : WON_STAGES.includes(stage) ? (wasWon && cur.closed_at) || new Date().toISOString() : null;
  const { error } = await supabase.from("deals").update({ stage, lost_reason: stage === "lost" ? reason!.trim() : null, closed_at }).eq("id", id);
  if (error) return { error: "invalid" as const };
  if (cur?.stage !== stage) await runEnter(supabase, id).catch(() => {});
  revalidatePath("/pipeline");
  revalidatePath(`/deals/${id}`);
  return {};
}

// Stages this user keeps hidden on their pipeline board (saved on their profile).
export async function setHiddenStages(stages: string[]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("profiles").update({ pipeline_hidden: stages.filter((s) => (STAGES as readonly string[]).includes(s)) }).eq("id", user.id);
}

export async function moveDeal(id: string, stage: Stage, reason: string | null) {
  return setStage(id, stage, reason);
}

export async function updateDeal(id: string, f: FormData) {
  const supabase = await createClient();
  await supabase.from("deals").update(dealFields(f)).eq("id", id);
  const stage = String(f.get("stage")) as Stage;
  const { data } = await supabase.from("deals").select("stage").eq("id", id).single();
  const reason = text(f, "lost_reason");
  if (data && data.stage === stage && stage === "lost" && reason) {
    await supabase.from("deals").update({ lost_reason: reason }).eq("id", id);
  } else if (data && data.stage !== stage) {
    const r = await setStage(id, stage, reason);
    if (r.error) redirect(`/deals/${id}?error=${r.error}`);
  }
  revalidatePath(`/deals/${id}`);
  redirect(`/deals/${id}`);
}

export async function deleteDeal(id: string) {
  await (await createClient()).from("deals").delete().eq("id", id);
  redirect("/pipeline");
}

const TASK_KINDS = ["task", "call", "meeting", "email"];

export async function createTask(f: FormData) {
  const kind = String(f.get("kind"));
  const due_date = text(f, "due_date");
  if (!due_date) redirect("/tasks?error=1");
  const { error } = await (await createClient()).from("tasks").insert({
    title: text(f, "title"), kind: TASK_KINDS.includes(kind) ? kind : "task", due_date,
    due_time: text(f, "due_time"), notes: text(f, "notes"), contact_id: text(f, "contact_id"), deal_id: text(f, "deal_id"),
  });
  redirect(error ? "/tasks?error=1" : "/tasks");
}

export async function setTaskDone(id: string, done: boolean) {
  await (await createClient()).from("tasks").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id);
  revalidatePath("/tasks");
  revalidatePath("/calendar");
  revalidatePath("/");
}

export async function deleteTask(id: string) {
  await (await createClient()).from("tasks").delete().eq("id", id);
  revalidatePath("/tasks");
  revalidatePath("/calendar");
  revalidatePath("/");
}
