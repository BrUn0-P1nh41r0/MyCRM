import type { SupabaseClient } from "@supabase/supabase-js";

type Pair = { company_id: string | null; contact_id: string | null };

// True if this company/contact pair must be refused. An unchanged pair always passes, so old mismatched records stay editable.
// A contact with no company goes with any company.
export async function pairRefused(supabase: SupabaseClient, next: Pair, stored?: Pair | null) {
  if (!next.company_id || !next.contact_id) return false;
  if (stored && stored.company_id === next.company_id && stored.contact_id === next.contact_id) return false;
  const { data } = await supabase.from("contacts").select("company_id").eq("id", next.contact_id).maybeSingle();
  return !data || (!!data.company_id && data.company_id !== next.company_id);
}
