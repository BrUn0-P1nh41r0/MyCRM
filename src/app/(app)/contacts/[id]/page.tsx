import { notFound } from "next/navigation";
import { getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { addInteraction, addTag, deleteContact, removeTag, updateContact } from "../../actions";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const KINDS = ["note", "call", "email", "meeting", "whatsapp"] as const;
const BASES = ["consent", "contract", "legitimate_interest"] as const;

export default async function ContactPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const supabase = await createClient();
  const { data: c } = await supabase
    .from("contacts")
    .select("*, interactions(id,kind,body,occurred_at), contact_tags(tag_id, tags(name))")
    .eq("id", id).maybeSingle();
  if (!c) notFound();
  const { data: companies } = await supabase.from("companies").select("id,name").order("name");
  const interactions = [...c.interactions].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at));
  const tr = t as unknown as Record<string, string>;

  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-semibold">{c.full_name}</h1>

      <form action={updateContact.bind(null, id)} className="grid grid-cols-2 gap-2">
        <input name="full_name" required defaultValue={c.full_name} placeholder={t.name} className={input} />
        <input name="email" type="email" defaultValue={c.email ?? ""} placeholder={t.email} className={input} />
        <input name="phone" defaultValue={c.phone ?? ""} placeholder={t.phone} className={input} />
        <input name="job_title" defaultValue={c.job_title ?? ""} placeholder={t.jobTitle} className={input} />
        <input name="source" defaultValue={c.source ?? ""} placeholder={t.source} className={input} />
        <select name="company_id" defaultValue={c.company_id ?? ""} className={input}>
          <option value="">{t.company}: {t.none}</option>
          {companies?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <h2 className="col-span-2 mt-2 font-semibold">{t.gdpr}</h2>
        <select name="legal_basis" defaultValue={c.legal_basis} className={input} aria-label={t.legalBasis}>
          {BASES.map((b) => <option key={b} value={b}>{tr[b]}</option>)}
        </select>
        <input name="consent_at" type="date" defaultValue={c.consent_at?.slice(0, 10) ?? ""} aria-label={t.consentAt} className={input} />
        <input name="consent_source" defaultValue={c.consent_source ?? ""} placeholder={t.consentSource} className={`${input} col-span-2`} />
        <button className="col-span-2 rounded bg-black px-3 py-2 text-white dark:bg-white dark:text-black">{t.save}</button>
      </form>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.tags}</h2>
        <div className="flex flex-wrap gap-2">
          {c.contact_tags.map((ct: { tag_id: string; tags: unknown }) => (
            <form key={ct.tag_id} action={removeTag.bind(null, id, ct.tag_id)}>
              <button className="rounded-full bg-zinc-200 px-3 py-1 text-sm dark:bg-zinc-800">{(ct.tags as unknown as { name: string }).name} ×</button>
            </form>
          ))}
        </div>
        <form action={addTag.bind(null, id)} className="flex gap-2">
          <input name="tag" placeholder={t.addTag} className={input} />
          <button className="rounded border px-3 py-2">{t.addTag}</button>
        </form>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t.notes}</h2>
        <form action={addInteraction.bind(null, id)} className="flex gap-2">
          <select name="kind" className={input}>{KINDS.map((k) => <option key={k} value={k}>{tr[k] ?? t.email}</option>)}</select>
          <input name="body" required placeholder={t.addNote} className={`${input} flex-1`} />
          <button className="rounded border px-3 py-2">{t.addNote}</button>
        </form>
        <ul className="flex flex-col gap-2">
          {interactions.map((i) => (
            <li key={i.id} className="rounded border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="text-xs text-zinc-500">{tr[i.kind] ?? t.email} · {new Date(i.occurred_at).toLocaleString()}</div>
              <div className="whitespace-pre-wrap">{i.body}</div>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex gap-3">
        <a href={`/contacts/${id}/export`} className="rounded border px-3 py-2">{t.exportData}</a>
        <form action={deleteContact.bind(null, id)}>
          <button className="rounded border border-red-600 px-3 py-2 text-red-600">{t.deleteContact}</button>
        </form>
      </div>
    </div>
  );
}
