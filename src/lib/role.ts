import type { SupabaseClient } from "@supabase/supabase-js";

// Only decides which delete buttons to show; the database (can_delete() in 0012) is what actually refuses the delete.
// Keep this list in step with that function.
const DELETE_ROLES = ["owner"];

export async function canDelete(supabase: SupabaseClient) {
  const { data: { user } } = await supabase.auth.getUser();
  const { data } = await supabase.from("memberships").select("role").eq("user_id", user?.id ?? "").limit(1).maybeSingle();
  return DELETE_ROLES.includes(data?.role ?? "");
}
