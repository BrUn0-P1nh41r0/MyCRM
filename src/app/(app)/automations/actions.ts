"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { STAGES } from "@/lib/pipeline";
import { createClient } from "@/lib/supabase/server";

export async function createAutomation(f: FormData) {
  const trigger = String(f.get("trigger"));
  const stage = String(f.get("stage"));
  const title = String(f.get("title") ?? "").trim();
  const days = Math.floor(Number(f.get("days")));
  if (!["enter", "stale"].includes(trigger) || !(STAGES as readonly string[]).includes(stage) || !title || !(days >= 0 && days <= 365)) redirect("/automations?error=1");
  const { error } = await (await createClient()).from("automations").insert({ trigger, stage, title, days });
  if (error) redirect("/automations?error=1");
  revalidatePath("/automations");
}

export async function deleteAutomation(id: string) {
  await (await createClient()).from("automations").delete().eq("id", id);
  revalidatePath("/automations");
}
