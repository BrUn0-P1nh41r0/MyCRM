import { fmtDate } from "@/lib/dates";
import Link from "next/link";
import { getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { createQuote } from "./actions";
import { allRows } from "@/lib/paged";
import { CompanyContact } from "../company-contact";
import { Submit } from "@/app/(app)/submit";
import { Modal } from "../modal";
import { QUOTE_BADGE } from "@/lib/quote";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Quotes({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ error }, t] = await Promise.all([searchParams, getT()]);
  const supabase = await createClient();
  const [{ data: quotes }, contacts, companies] = await Promise.all([
    supabase.from("quotes").select("id,number,status,issue_date,companies(name),contacts(full_name)").order("created_at", { ascending: false }),
    allRows((a, b) => supabase.from("contacts").select("id,full_name,company_id").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
  ]);
  const tr = t as unknown as Record<string, string>;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t.quotes}</h1>
        <Modal errors={{ "*": t.quoteNotOk, company: t.quoteNeedsCompany, mismatch: t.pairMismatch }} button={`+ ${t.createQuote}`} title={t.createQuote} closeLabel={t.cancel} className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover">
          <form action={createQuote} className="grid grid-cols-2 gap-2">
            <CompanyContact companies={companies} contacts={contacts} requiredCompany labels={{ company: t.company, contact: t.contact, none: t.none }} className={input} />
            <select name="language" aria-label={t.language} className={input}><option value="pt-PT">Português</option><option value="en">English</option></select>
            <input name="valid_until" type="date" aria-label={t.validUntil} className={input} />
            <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.createQuote}</Submit>
          </form>
        </Modal>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error === "company" ? t.quoteNeedsCompany : error === "mismatch" ? t.pairMismatch : t.quoteNotOk}</p>}
      {!quotes?.length ? <p className="text-zinc-500">{t.noResults}</p> : (
        <div className="overflow-x-auto rounded-xl border border-zinc-800">
          <table className="w-full text-sm">
            <thead className="border-b border-zinc-800 bg-zinc-900/60"><tr>
              <th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.quotes}</th><th className="hidden px-3 sm:table-cell py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.company}</th><th className="px-3 py-2 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">{t.statusLabel}</th><th className="hidden px-3 sm:table-cell py-2 text-right text-xs font-medium uppercase tracking-wide text-zinc-500">{t.issueDate}</th>
            </tr></thead>
            <tbody className="divide-y divide-zinc-800">
              {quotes.map((q) => {
                const who = (q.companies as unknown as { name: string } | null)?.name ?? (q.contacts as unknown as { full_name: string } | null)?.full_name ?? "";
                return (
                  <tr key={q.id} className="hover:bg-zinc-900/60">
                    <td className="px-3 py-2"><Link href={`/quotes/${q.id}`} className="font-medium hover:underline">{q.number}</Link><div className="truncate text-xs text-zinc-500 sm:hidden">{who}</div></td>
                    <td className="hidden px-3 py-2 text-zinc-500 sm:table-cell">{who}</td>
                    <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs ${QUOTE_BADGE[q.status] ?? QUOTE_BADGE.draft}`}>{tr[q.status]}</span></td>
                    <td className="hidden px-3 py-2 text-right text-zinc-500 sm:table-cell">{fmtDate(q.issue_date)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
