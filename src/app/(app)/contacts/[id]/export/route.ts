import { createClient } from "@/lib/supabase/server";

// GDPR data-subject access: everything held about one person, as JSON.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data } = await (await createClient())
    .from("contacts")
    .select("*, companies(*), interactions(*), contact_tags(tags(name))")
    .eq("id", id).maybeSingle();
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(JSON.stringify(data, null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="contact-${id}.json"` },
  });
}
