import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// No overview page: open the last project you looked at, or the first one in the sidebar. Only when there are no projects does this page show anything.
export default async function Projects({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const last = (await cookies()).get("last_project")?.value;
  const remembered = last && UUID.test(last) ? (await supabase.from("projects").select("id").eq("id", last).maybeSingle()).data : null;
  const first = remembered ?? (await supabase.from("projects").select("id").order("name").order("id").limit(1).maybeSingle()).data;
  if (first) redirect(`/projects/${first.id}${error ? "?error=1" : ""}`);
  const t = await getT();
  return (
    <div className="flex flex-col gap-3">
      {error && <p role="alert" className="text-red-600">{t.projectError}</p>}
      <p className="text-zinc-500">{t.noProjects}</p>
    </div>
  );
}
