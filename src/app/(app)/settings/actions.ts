"use server";

import { redirect } from "next/navigation";
import { cleanNif, isValidNif } from "@/lib/nif";
import { createClient } from "@/lib/supabase/server";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim() || null;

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
