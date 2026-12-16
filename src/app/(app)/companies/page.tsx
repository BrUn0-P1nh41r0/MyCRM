import Link from "next/link";
import { getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { CompanyForm } from "./form";

export default async function Companies() {
  const t = await getT();
  const { data } = await (await createClient()).from("companies").select("id,name,nif,contacts(count)").order("name");
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t.companies}</h1>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {data?.length ? data.map((c) => (
          <li key={c.id} className="py-2">
            <Link href={`/companies/${c.id}`} className="font-medium">{c.name}</Link>
            <span className="ml-2 text-sm text-zinc-500">{[c.nif, `${(c.contacts as unknown as { count: number }[])[0]?.count ?? 0} ${(c.contacts as unknown as { count: number }[])[0]?.count === 1 ? t.contact : t.contactsCount}`].filter(Boolean).join(" · ")}</span>
          </li>
        )) : <li className="py-2 text-zinc-500">{t.noResults}</li>}
      </ul>
      <CompanyForm t={t} />
    </div>
  );
}
