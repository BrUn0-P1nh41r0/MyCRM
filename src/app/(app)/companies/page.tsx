import Link from "next/link";
import { getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { Modal } from "../modal";
import { CompanyForm } from "./form";

export default async function Companies() {
  const t = await getT();
  const { data } = await (await createClient()).from("companies").select("id,name,nif,contacts(count)").order("name");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t.companies}</h1>
        <Modal button={`+ ${t.newCompany}`} title={t.newCompany} closeLabel={t.cancel} keepOpen className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover">
          <CompanyForm t={t} />
        </Modal>
      </div>
      <div className="overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-800 bg-zinc-900/60"><tr>
            <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.name}</th><th className="hidden px-3 sm:table-cell py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.nif}</th><th className="px-3 py-2 text-right text-xs font-medium uppercase tracking-wide text-zinc-500">{t.contactsCount}</th>
          </tr></thead>
          <tbody className="divide-y divide-zinc-800">
            {data?.length ? data.map((c) => (
              <tr key={c.id} className="hover:bg-zinc-900/60">
                <td className="px-3 py-2"><Link href={`/companies/${c.id}`} className="font-medium hover:underline">{c.name}</Link>{c.nif && <div className="text-xs text-zinc-500 sm:hidden">{c.nif}</div>}</td>
                <td className="hidden px-3 py-2 text-zinc-500 sm:table-cell">{c.nif}</td>
                <td className="px-3 py-2 text-right tabular-nums text-zinc-500">{(c.contacts as unknown as { count: number }[])[0]?.count ?? 0}</td>
              </tr>
            )) : <tr><td colSpan={3} className="px-3 py-3 text-zinc-500">{t.noResults}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
