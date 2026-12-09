"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cleanNif, isValidNif } from "@/lib/nif";
import { parseContactsCsv } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";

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
  const { data: companies } = await supabase.from("companies").select("id,name");
  const byName = new Map((companies ?? []).map((c) => [c.name.toLowerCase(), c.id]));
  const { data: existing } = await supabase.from("contacts").select("id,email").not("email", "is", null);
  const byEmail = new Map((existing ?? []).map((c) => [c.email!.toLowerCase(), c.id]));
  let created = 0, updated = 0, skipped = 0;
  for (const r of rows) {
    if (!r.full_name) { skipped++; continue; }
    const email = r.email.toLowerCase() || null;
    const values = { full_name: r.full_name, email, phone: r.phone || null, job_title: r.job_title || null, source: r.source || null, company_id: byName.get(r.company.toLowerCase()) ?? null };
    const id = email ? byEmail.get(email) : undefined;
    const { error } = id ? await supabase.from("contacts").update(values).eq("id", id) : await supabase.from("contacts").insert(values);
    if (error) skipped++; else if (id) updated++; else { created++; if (email) byEmail.set(email, "new"); }
  }
  revalidatePath("/contacts");
  return { created, updated, skipped };
}
