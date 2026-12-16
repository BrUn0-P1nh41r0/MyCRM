import Link from "next/link";
import { notFound } from "next/navigation";
import { getT } from "@/i18n";
import { eur, lineNet, quoteTotals } from "@/lib/quote";
import { getConnection } from "@/lib/mail";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { ToField } from "./to-field";
import { sendQuoteEmail } from "../../mail-actions";
import { addItem, deleteItem, deleteQuote, setQuoteStatus, updateQuote } from "../actions";
import { allRows } from "@/lib/paged";
import { CompanyContact } from "../../company-contact";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const btn = "rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700";

export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; mail?: string }> }) {
  const [{ id }, { error, mail }, t] = await Promise.all([params, searchParams, getT()]);
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("*, contacts(full_name,email), companies(email), deals(contact_id, contacts(full_name,email))").eq("id", id).maybeSingle();
  if (!q) notFound();
  const [conn, mayDelete] = await Promise.all([getConnection(supabase), canDelete(supabase)]);
  const [{ data: items }, contacts, companies, { data: org }] = await Promise.all([
    supabase.from("quote_items").select("*").eq("quote_id", id).order("position"),
    allRows((a, b) => supabase.from("contacts").select("id,full_name,company_id").order("full_name").order("id").range(a, b)),
    allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b)),
    supabase.from("organizations").select("legal_name,nif,address").eq("id", q.organization_id).single(),
  ]);
  const tr = t as unknown as Record<string, string>;
  const lines = (items ?? []).map((i) => ({ ...i, quantity: Number(i.quantity), unit_price: Number(i.unit_price), discount_pct: Number(i.discount_pct), vat_rate: Number(i.vat_rate) }));
  const tot = quoteTotals(lines);
  const money = (c: number) => eur(c, q.language);
  // Same fallback as the PDF/email loader: own contact, then the deal's contact, then the company's address.
  const deal = q.deals as { contact_id: string | null; contacts: { full_name: string; email: string | null } | null } | null;
  const email = (q.contacts as { email: string | null } | null)?.email ?? deal?.contacts?.email ?? (q.companies as { email: string | null } | null)?.email ?? "";
  const mailto = `mailto:${email}?subject=${encodeURIComponent(`${t.quote} ${q.number}`)}&body=${encodeURIComponent(`${t.quote} ${q.number}: ${money(tot.total)}`)}`;
  const pt = q.language !== "en";
  const toDefault = email || "";
  // Everyone we could write to: the quote's or deal's contact first, then the company's other contacts, then the company's own address.
  const { data: coContacts } = q.company_id ? await supabase.from("contacts").select("full_name,email").eq("company_id", q.company_id).not("email", "is", null).order("full_name").limit(50) : { data: [] };
  const seen = new Set<string>();
  const recipients = [
    ...(email ? [{ label: (q.contacts as { full_name?: string } | null)?.full_name ?? deal?.contacts?.full_name ?? t.contact, email }] : []),
    ...(coContacts ?? []).map((c) => ({ label: c.full_name, email: c.email! })),
    ...((q.companies as { email: string | null } | null)?.email ? [{ label: t.company, email: (q.companies as { email: string }).email }] : []),
  ].filter((r) => { const k = r.email.toLowerCase(); return !seen.has(k) && !!seen.add(k); });
  const subjectDefault = `${t.quote} ${q.number}`;
  const bodyDefault = pt ? `Olá,\n\nSegue em anexo o orçamento ${q.number}.\n\nCumprimentos` : `Hello,\n\nPlease find quote ${q.number} attached.\n\nKind regards`;
  const mailMsg = mail === "sent" ? t.mailSent : mail === "failed" ? t.mailFailed : mail === "invalid" ? t.mailInvalid : mail === "notConnected" ? t.mailNotConnected : null;
  const locked = q.status !== "draft"; // sent, accepted and rejected quotes are frozen in the database; "back to draft" unlocks
  const incomplete = !org?.legal_name || !org?.nif || !org?.address;
  const next: [string, string][] = q.status === "draft" ? [["sent", t.markSent]] : q.status === "sent" ? [["accepted", t.markAccepted], ["rejected", t.markRejected], ["draft", t.backToDraft]] : [["draft", t.backToDraft]];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">{t.quote} {q.number}</h1>
        <span className="rounded bg-zinc-100 px-2 py-1 text-sm dark:bg-zinc-800">{tr[q.status]}</span>
      </div>
      {error && <p className="text-sm text-red-600">{error === "company" ? t.quoteNeedsCompany : error === "mismatch" ? t.pairMismatch : t.quoteNotOk}</p>}
      {mailMsg && <p className={`text-sm ${mail === "sent" ? "text-green-700" : "text-red-600"}`}>{mailMsg}</p>}
      {locked && <p className="rounded border border-zinc-300 p-3 text-sm dark:border-zinc-700">{t.quoteLocked}</p>}
      {incomplete && <p className="rounded border border-amber-400 p-3 text-sm">{t.settingsIncomplete} <Link href="/settings" className="underline">{t.settings}</Link></p>}
      <div className="flex flex-wrap gap-2">
        <a href={`/quotes/${id}/pdf`} className={btn}>{t.downloadPdf}</a>
        {!conn && <a href={mailto} className={btn}>{t.emailQuote}</a>}
        {next.map(([s, label]) => <form key={s} action={setQuoteStatus.bind(null, id, s)}><Submit className={btn}>{label}</Submit></form>)}
      </div>
      {conn ? (
        <form action={sendQuoteEmail.bind(null, id)} className="grid gap-2">
          <h2 className="font-semibold">{t.sendQuoteEmail}</h2>
          <ToField options={recipients} defaultTo={toDefault} placeholder={t.to} className={input} />
          {!recipients.length && <p className="text-sm text-zinc-500">{t.noEmailOnFile}</p>}
          <input name="subject" required defaultValue={subjectDefault} aria-label={t.subject} className={input} />
          <textarea name="body" required rows={4} defaultValue={bodyDefault} aria-label={t.message} className={input} />
          <Submit className="rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.sendQuoteEmail}</Submit>
        </form>
      ) : <p className="text-sm text-zinc-500">{t.mailNotConnected} <Link href="/settings" className="underline">{t.settings}</Link></p>}
      {!locked && <form action={updateQuote.bind(null, id)} className="grid grid-cols-2 gap-2">
        <CompanyContact companies={companies} contacts={contacts} requiredCompany company={q.company_id ?? ""} contact={q.contact_id ?? deal?.contact_id ?? ""} labels={{ company: t.company, contact: t.contact, none: t.none }} className={input} />
        <input name="issue_date" type="date" required defaultValue={q.issue_date} aria-label={t.issueDate} className={input} />
        <input name="valid_until" type="date" defaultValue={q.valid_until ?? ""} aria-label={t.validUntil} className={input} />
        <select name="language" defaultValue={q.language} aria-label={t.language} className={`${input} col-span-2`}><option value="pt-PT">Português</option><option value="en">English</option></select>
        <textarea name="notes" defaultValue={q.notes ?? ""} placeholder={t.notesLabel} aria-label={t.notesLabel} className={`${input} col-span-2`} />
        <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.save}</Submit>
      </form>}
      <section className="flex flex-col gap-2">
        {!lines.length ? <p className="text-zinc-500">{t.noItems}</p> : (
          <div className="overflow-x-auto"><table className="w-full whitespace-nowrap text-sm [&_td]:pr-3 [&_th]:pr-3">
            <thead><tr className="text-left text-zinc-500"><th>{t.description}</th><th className="text-right">{t.quantity}</th><th className="text-right">{t.unitPrice}</th><th className="text-right">{t.discountPct}</th><th className="text-right">{t.vatRate}</th><th className="text-right">{t.total}</th><th /></tr></thead>
            <tbody>{lines.map((l) => (
              <tr key={l.id} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="whitespace-normal py-1 pr-2">{l.description}</td><td className="text-right">{l.quantity}</td><td className="text-right">{money(Math.round(l.unit_price * 100))}</td>
                <td className="text-right">{l.discount_pct}</td><td className="text-right">{l.vat_rate}</td><td className="text-right">{money(lineNet(l))}</td>
                <td className="text-right">{!locked && <form action={deleteItem.bind(null, id, l.id)}><Submit aria-label={t.delete} className="text-red-600">×</Submit></form>}</td>
              </tr>))}</tbody>
          </table></div>
        )}
        <div className="flex flex-col items-end text-sm">
          <span>{t.subtotal}: {money(tot.net)}</span>
          {tot.vat.map((v) => <span key={v.rate}>{t.vat} {v.rate}%: {money(v.amount)}</span>)}
          <span className="font-semibold">{t.total}: {money(tot.total)}</span>
        </div>
        {!locked && <form action={addItem.bind(null, id)} className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          <input name="description" required placeholder={t.description} aria-label={t.description} className={`${input} col-span-4 sm:col-span-6`} />
          <input name="quantity" inputMode="decimal" defaultValue="1" aria-label={t.quantity} className={input} />
          <input name="unit_price" inputMode="decimal" placeholder={t.unitPrice} aria-label={t.unitPrice} className={`${input} col-span-2`} />
          <input name="discount_pct" inputMode="decimal" defaultValue="0" aria-label={t.discountPct} className={input} />
          <select name="vat_rate" defaultValue="23" aria-label={t.vatRate} className={`${input} col-span-2 sm:col-span-1`}>{[23, 13, 6, 0].map((r) => <option key={r} value={r}>{r}%</option>)}</select>
          <Submit className={`${btn} col-span-2 sm:col-span-1`}>{t.addLine}</Submit>
        </form>}
      </section>
      {!locked && mayDelete && <form action={deleteQuote.bind(null, id)}><Submit className="rounded border border-red-600 px-3 py-2 text-red-600">{t.delete}</Submit></form>}
    </div>
  );
}
