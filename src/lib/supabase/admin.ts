import { createClient } from "@supabase/supabase-js";
import { timedFetch } from "@/lib/timing";

// Service-role client: bypasses RLS. Server-only, and only for the owner-guarded staff actions.
export const adminConfigured = () => !!process.env.SUPABASE_SERVICE_ROLE_KEY;

export const adminClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false }, global: { fetch: timedFetch } });
