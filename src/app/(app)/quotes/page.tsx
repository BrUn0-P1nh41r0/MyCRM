import Link from "next/link";
import { getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { createQuote } from "./actions";
import { allRows } from "@/lib/paged";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Quotes({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ error }, t] = await Promise.all([searchParams, getT()]);
  const supabase = await createClient();
  const [{ data: quotes }, contacts, companies] = await Promise.all([
    supabase.from("quotes").select("id,number,status,issue_date,companies(name),contacts(full_name)").order("created_at", { ascending: false }),
    allRows((a, b) => supabase.from("contacts").select("id,full_name").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
  ]);
  const tr = t as unknown as Record<string, string>;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t.quotes}</h1>
      {error && <p className="text-sm text-red-600">{error === "company" ? t.quoteNeedsCompany : t.quoteNotOk}</p>}
      <form action={createQuote} className="grid grid-cols-2 gap-2">
        <select name="company_id" required aria-label={t.company} className={input}><option value="">{t.company}</option>{companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="contact_id" className={input}><option value="">{t.contact}: {t.none}</option>{contacts?.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</select>
        <select name="language" aria-label={t.language} className={input}><option value="pt-PT">Português</option><option value="en">English</option></select>
        <input name="valid_until" type="date" aria-label={t.validUntil} className={input} />
        <button className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.createQuote}</button>
      </form>
      {!quotes?.length ? <p className="text-zinc-500">{t.noResults}</p> : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {quotes.map((q) => {
            const who = (q.companies as unknown as { name: string } | null)?.name ?? (q.contacts as unknown as { full_name: string } | null)?.full_name ?? "";
            return (
              <li key={q.id} className="flex justify-between py-2">
                <Link href={`/quotes/${q.id}`} className="font-medium hover:underline">{q.number} <span className="font-normal text-zinc-500">{who}</span></Link>
                <span className="text-sm text-zinc-500">{tr[q.status]} · {q.issue_date}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
