import Link from "next/link";
import { notFound } from "next/navigation";
import { getT } from "@/i18n";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { deleteCompany } from "../../actions";
import { Submit } from "@/app/(app)/submit";
import { LinkedProjects } from "../../linked-projects";

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const supabase = await createClient();
  const mayDelete = await canDelete(supabase);
  const { data: c } = await supabase.from("companies").select("*, contacts(id,full_name,email)").eq("id", id).maybeSingle();
  if (!c) notFound();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{c.name}</h1>
      <p className="text-zinc-500">{[c.nif && `NIF ${c.nif}`, c.email, c.phone, c.website, c.address, c.country].filter(Boolean).join(" · ")}</p>
      <h2 className="font-semibold">{t.linkedContacts}</h2>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {c.contacts.length ? c.contacts.map((k: { id: string; full_name: string; email: string | null }) => (
          <li key={k.id} className="py-2"><Link href={`/contacts/${k.id}`}>{k.full_name}</Link> <span className="text-sm text-zinc-500">{k.email}</span></li>
        )) : <li className="py-2 text-zinc-500">{t.noResults}</li>}
      </ul>
      <LinkedProjects by="company_id" id={id} />
      {mayDelete && <form action={deleteCompany.bind(null, id)}><Submit className="rounded border border-red-600 px-3 py-2 text-red-600">{t.delete}</Submit></form>}
    </div>
  );
}
