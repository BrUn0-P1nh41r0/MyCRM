import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { timedFetch } from "@/lib/timing";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { fetch: timedFetch },
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(list) {
          // Server Components cannot set cookies; the proxy refreshes the session instead.
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {}
        },
      },
    },
  );
}
