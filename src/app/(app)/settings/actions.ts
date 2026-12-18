"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cleanNif, isValidNif } from "@/lib/nif";
import { createClient } from "@/lib/supabase/server";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;

// Your own display name (shown in the menu and as the author of changes). Empty = back to the email handle.
export async function saveName(f: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase.from("profiles").update({ full_name: text(f, "full_name")?.slice(0, 80) ?? null }).eq("id", user?.id ?? "").select("id");
  revalidatePath("/", "layout"); // the menu in the layout shows the name
  redirect(`/settings?${error || !data?.length ? "nameerror=1" : "namesaved=1"}`);
}

export async function saveSettings(f: FormData) {
  const nif = cleanNif(String(f.get("nif") ?? "")) || null;
  if (nif && !isValidNif(nif)) redirect("/settings?error=nif");
  const supabase = await createClient();
  const { data: org } = await supabase.from("organizations").select("id").limit(1).single();
  const { data: saved, error } = await supabase.from("organizations").update({
    name: text(f, "name") ?? "My company", legal_name: text(f, "legal_name"), nif, address: text(f, "address"),
    email: text(f, "email"), phone: text(f, "phone"), website: text(f, "website"), iban: text(f, "iban"),
  }).eq("id", org?.id ?? "").select("id"); // row-level security refuses silently (0 rows), so check the count
  redirect(`/settings?${error || !saved?.length ? "error=1" : "saved=1"}`);
}

// Loads a downloaded backup into an organization that has no data yet; the database function does the checks (owner only, empty only).
export async function restoreBackup(f: FormData) {
  const file = f.get("file");
  let tables: unknown;
  try { tables = file instanceof File && file.size ? JSON.parse(await file.text()).tables : null; } catch { tables = null; }
  if (!tables || typeof tables !== "object") redirect("/settings?restore=bad");
  const { error } = await (await createClient()).rpc("restore_backup", { data: tables as never });
  redirect(`/settings?restore=${!error ? "ok" : error.message.includes("not_empty") ? "notEmpty" : error.message.includes("not_owner") ? "forbidden" : error.message.includes("bad_file") ? "bad" : "error"}`);
}
