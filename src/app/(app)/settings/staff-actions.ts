"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { hashToken, newToken } from "@/lib/api-token";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// The caller must be an owner; returns their organization id. Everything below uses this, never a client-sent org id.
async function ownerOrg() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: m } = await supabase.from("memberships").select("organization_id,role").eq("user_id", user?.id ?? "").eq("role", "owner").limit(1).maybeSingle();
  if (!user || !m || !adminConfigured()) redirect("/settings?staff=forbidden");
  return { org: m.organization_id as string, me: user.id };
}

export async function createStaff(f: FormData) {
  const { org } = await ownerOrg();
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const password = String(f.get("password") ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || password.length < 8) redirect("/settings?staff=invalid");
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) redirect(`/settings?staff=${/registered|exists/i.test(error?.message ?? "") ? "exists" : "error"}`);
  // The signup trigger gave them a personal organization; join the owner's instead and drop the empty personal one.
  const id = data.user.id;
  const { data: own } = await admin.from("memberships").select("organization_id").eq("user_id", id);
  const { error: joinError } = await admin.from("memberships").insert({ organization_id: org, user_id: id, role: "member" });
  if (joinError) { await admin.auth.admin.deleteUser(id); redirect("/settings?staff=error"); }
  const { error: dropError } = await admin.from("organizations").delete().in("id", (own ?? []).map((m) => m.organization_id));
  if (dropError) { await admin.auth.admin.deleteUser(id); redirect("/settings?staff=error"); } // never leave them owner of a stray organization
  revalidatePath("/settings");
  redirect("/settings?staff=created");
}

export async function removeStaff(userId: string) {
  const { org, me } = await ownerOrg();
  if (userId === me) redirect("/settings?staff=forbidden");
  const { data: m } = await adminClient().from("memberships").select("role").eq("organization_id", org).eq("user_id", userId).maybeSingle();
  if (!m || m.role === "owner") redirect("/settings?staff=forbidden"); // only members of the owner's own organization
  await adminClient().auth.admin.deleteUser(userId);
  revalidatePath("/settings");
  redirect("/settings?staff=removed");
}

export async function changePassword(f: FormData) {
  const password = String(f.get("password") ?? "");
  if (password.length < 8) redirect("/settings?staff=invalid");
  const { error } = await (await createClient()).auth.updateUser({ password });
  redirect(`/settings?staff=${error ? "error" : "pwchanged"}`);
}

// Tokens act as a staff member (never the owner), so they can create and edit but not delete. The token is shown once and only its hash is kept.
export async function createApiToken(_: unknown, f: FormData): Promise<{ token?: string; error?: boolean }> {
  const { org } = await ownerOrg();
  const userId = String(f.get("user_id") ?? "");
  const name = String(f.get("name") ?? "").trim().slice(0, 80);
  const { data: m } = await adminClient().from("memberships").select("role").eq("organization_id", org).eq("user_id", userId).maybeSingle();
  if (!name || m?.role !== "member") return { error: true };
  const token = newToken();
  const { error } = await adminClient().from("api_tokens").insert({ organization_id: org, user_id: userId, name, token_hash: hashToken(token) });
  if (error) return { error: true };
  revalidatePath("/settings");
  return { token };
}

export async function revokeApiToken(id: string) {
  const { org } = await ownerOrg();
  await adminClient().from("api_tokens").delete().eq("id", id).eq("organization_id", org);
  revalidatePath("/settings");
}
