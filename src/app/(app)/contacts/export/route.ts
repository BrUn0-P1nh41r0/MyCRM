import { toContactsCsv } from "@/lib/csv";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const { data } = await (await createClient())
    .from("contacts").select("full_name,email,phone,job_title,source,companies(name)").order("full_name");
  const rows = (data ?? []).map((c) => ({ ...c, email: c.email ?? "", phone: c.phone ?? "", job_title: c.job_title ?? "", source: c.source ?? "", company: (c.companies as unknown as { name: string } | null)?.name ?? "" }));
  return new Response(toContactsCsv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="contacts.csv"' },
  });
}
