import Link from "next/link";
import { getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { createContact } from "../actions";
import { ImportForm } from "./import-form";
import { allRows } from "@/lib/paged";
import { Submit } from "@/app/(app)/submit";
import { Modal } from "../modal";

const PAGE = 25;
const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Contacts({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { q = "", page = "1" } = await searchParams;
  const t = await getT();
  const supabase = await createClient();
  const p = Math.max(1, Number(page) || 1);
  let query = supabase.from("contacts").select("id,full_name,email,phone,companies(name)", { count: "exact" }).order("full_name").range((p - 1) * PAGE, p * PAGE - 1);
  // Commas, parentheses and wildcards would break the PostgREST filter syntax.
  const term = q.replace(/[,()%*\\]/g, " ").trim();
  if (term) query = query.or(`full_name.ilike.%${term}%,email.ilike.%${term}%`);
  const { data: contacts, count } = await query;
  const companies = await allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b));
  const qs = (n: number) => `/contacts?${new URLSearchParams({ q, page: String(n) })}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">{t.contacts}</h1>
        <div className="flex flex-wrap items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- file download, not a page */}
          <a href="/contacts/export" className="rounded-lg border border-zinc-700 px-3 py-2 text-sm hover:bg-zinc-800">{t.exportCsv}</a>
          <Modal button={t.importCsv} title={t.importCsv} closeLabel={t.cancel} keepOpen className="rounded-lg border border-zinc-700 px-3 py-2 text-sm hover:bg-zinc-800">
            <ImportForm t={t} />
          </Modal>
          <Modal errors={{ "*": t.projectError }} button={`+ ${t.newContact}`} title={t.newContact} closeLabel={t.cancel} className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover">
            <form action={createContact} className="grid grid-cols-2 gap-2">
              <input name="full_name" required placeholder={t.name} className={input} />
              <input name="email" type="email" placeholder={t.email} className={input} />
              <input name="phone" placeholder={t.phone} className={input} />
              <input name="job_title" placeholder={t.jobTitle} className={input} />
              <input name="source" placeholder={t.source} className={input} />
              <select name="company_id" className={input}>
                <option value="">{t.company}: {t.none}</option>
                {companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.create}</Submit>
            </form>
          </Modal>
        </div>
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={q} placeholder={t.search} className={`${input} flex-1`} />
        <button className="rounded border px-3 py-2">{t.search}</button>
      </form>
      <div className="overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full text-sm">
          <thead className="border-b border-zinc-800 bg-zinc-900/60"><tr>
            <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.name}</th><th className="hidden px-3 sm:table-cell py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.email}</th><th className="hidden px-3 md:table-cell py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.phone}</th><th className="hidden px-3 sm:table-cell py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.company}</th>
          </tr></thead>
          <tbody className="divide-y divide-zinc-800">
            {contacts?.length ? contacts.map((c) => (
              <tr key={c.id} className="hover:bg-zinc-900/60">
                <td className="px-3 py-2"><Link href={`/contacts/${c.id}`} className="font-medium hover:underline">{c.full_name}</Link><div className="truncate text-xs text-zinc-500 sm:hidden">{[c.email, (c.companies as unknown as { name: string } | null)?.name].filter(Boolean).join(" · ")}</div></td>
                <td className="hidden px-3 py-2 text-zinc-500 sm:table-cell [overflow-wrap:anywhere]">{c.email}</td>
                <td className="hidden px-3 py-2 text-zinc-500 md:table-cell">{c.phone}</td>
                <td className="hidden px-3 py-2 text-zinc-500 sm:table-cell">{(c.companies as unknown as { name: string } | null)?.name}</td>
              </tr>
            )) : <tr><td colSpan={4} className="px-3 py-3 text-zinc-500">{t.noResults}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex gap-4">
        {p > 1 && <Link href={qs(p - 1)}>{t.previous}</Link>}
        {(count ?? 0) > p * PAGE && <Link href={qs(p + 1)}>{t.next}</Link>}
      </div>
    </div>
  );
}
