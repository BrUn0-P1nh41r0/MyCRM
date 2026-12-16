import { fmtDateTime } from "@/lib/dates";
import { notFound } from "next/navigation";
import { getT } from "@/i18n";
import { getConnection } from "@/lib/mail";
import { renderTemplate } from "@/lib/template";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { sendContactEmail } from "../../mail-actions";
import { WhatsAppButton } from "./whatsapp-button";
import { whatsappNumber, whatsappUrl } from "@/lib/whatsapp";
import { addInteraction, addTag, deleteContact, logWhatsAppStart, removeTag, updateContact } from "../../actions";
import { allRows } from "@/lib/paged";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
const KINDS = ["note", "call", "email", "meeting", "whatsapp"] as const;
const BASES = ["consent", "contract", "legitimate_interest"] as const;

export default async function ContactPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mail?: string; tpl?: string; wtpl?: string }> }) {
  const [{ id }, { mail, tpl, wtpl }] = await Promise.all([params, searchParams]);
  const t = await getT();
  const supabase = await createClient();
  const mayDelete = await canDelete(supabase);
  const { data: c } = await supabase
    .from("contacts")
    .select("*, interactions(id,kind,body,occurred_at,direction,subject,link), contact_tags(tag_id, tags(name))")
    .eq("id", id).maybeSingle();
  if (!c) notFound();
  const companies = await allRows((a, b) => supabase.from("companies").select("id,name").order("name").order("id").range(a, b));
  const conn = await getConnection(supabase);
  const { data: all } = await supabase.from("email_templates").select("id,name,subject,body,channel").order("name");
  const templates = all?.filter((x) => x.channel === "email");
  const waTemplates = all?.filter((x) => x.channel === "whatsapp");
  const chosen = templates?.find((x) => x.id === tpl);
  const waChosen = waTemplates?.find((x) => x.id === wtpl);
  const vars = { name: c.full_name, company: companies?.find((o) => o.id === c.company_id)?.name ?? "" };
  const waNumber = whatsappNumber(c.phone);
  const waText = waChosen ? renderTemplate(waChosen.body, vars) : "";
  const mailMsg = mail === "sent" ? t.mailSent : mail === "failed" ? t.mailFailed : mail === "invalid" ? t.mailInvalid : mail === "notConnected" ? t.mailNotConnected : null;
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
        <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.save}</Submit>
      </form>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.tags}</h2>
        <div className="flex flex-wrap gap-2">
          {c.contact_tags.map((ct: { tag_id: string; tags: unknown }) => (
            <form key={ct.tag_id} action={removeTag.bind(null, id, ct.tag_id)}>
              <Submit className="rounded-full bg-zinc-200 px-3 py-1 text-sm dark:bg-zinc-800">{(ct.tags as unknown as { name: string }).name} ×</Submit>
            </form>
          ))}
        </div>
        <form action={addTag.bind(null, id)} className="flex gap-2">
          <input name="tag" placeholder={t.addTag} className={input} />
          <Submit className="rounded border px-3 py-2">{t.addTag}</Submit>
        </form>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.whatsapp}</h2>
        {waNumber ? (
          <>
            {!!waTemplates?.length && (
              <form method="get" className="flex gap-2">
                {tpl && <input type="hidden" name="tpl" value={tpl} />}
                <select name="wtpl" defaultValue={wtpl ?? ""} aria-label={t.templatePick} className={`${input} flex-1`}>{waTemplates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                <button className="rounded border px-3 py-2">{t.useTemplate}</button>
              </form>
            )}
            <p className="text-sm text-zinc-500">{t.whatsappHint}</p>
            {waText && <p className="whitespace-pre-wrap rounded border border-zinc-200 p-3 text-sm dark:border-zinc-800">{waText}</p>}
            <WhatsAppButton href={whatsappUrl(waNumber, waText)} label={t.openWhatsApp} log={logWhatsAppStart.bind(null, id, t.whatsappStarted + (waText ? `: ${waText.slice(0, 200)}` : ""))} />
          </>
        ) : <p className="text-sm text-zinc-500">{t.noPhoneForWhatsApp}</p>}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t.sendEmail}</h2>
        {mailMsg && <p className={`text-sm ${mail === "sent" ? "text-green-700" : "text-red-600"}`}>{mailMsg}</p>}
        {!conn ? <p className="text-sm text-zinc-500">{t.mailNotConnected}</p> : (
          <>
            {!!templates?.length && (
              <form method="get" className="flex gap-2">
                {wtpl && <input type="hidden" name="wtpl" value={wtpl} />}
                <select name="tpl" defaultValue={tpl ?? ""} aria-label={t.templatePick} className={`${input} flex-1`}>{templates.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
                <button className="rounded border px-3 py-2">{t.useTemplate}</button>
              </form>
            )}
            <form key={tpl ?? "none"} action={sendContactEmail.bind(null, id)} className="grid gap-2">
              <input name="to" type="email" required defaultValue={c.email ?? ""} placeholder={t.to} aria-label={t.to} className={input} />
              <input name="subject" required defaultValue={chosen?.subject ? renderTemplate(chosen.subject, vars) : ""} placeholder={t.subject} aria-label={t.subject} className={input} />
              <textarea name="body" required rows={5} defaultValue={chosen ? renderTemplate(chosen.body, vars) : ""} placeholder={t.message} aria-label={t.message} className={input} />
              <Submit className="rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.sendEmail}</Submit>
            </form>
          </>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-semibold">{t.notes}</h2>
        <form action={addInteraction.bind(null, id)} className="flex flex-wrap gap-2">
          <select name="kind" className={input}>{KINDS.map((k) => <option key={k} value={k}>{tr[k] ?? t.email}</option>)}</select>
          <input name="body" required placeholder={t.addNote} className={`${input} min-w-40 flex-1`} />
          <Submit className="rounded border px-3 py-2">{t.addNote}</Submit>
        </form>
        <ul className="flex flex-col gap-2">
          {interactions.map((i) => (
            <li key={i.id} className="rounded border border-zinc-200 p-3 dark:border-zinc-800">
              <div className="text-xs text-zinc-500">{tr[i.kind] ?? t.email}{i.direction === "in" ? " ←" : i.direction === "out" ? " →" : ""} · {fmtDateTime(i.occurred_at)}</div>
              {i.subject && <div className="font-medium">{i.link ? <a href={i.link} target="_blank" rel="noreferrer" className="underline">{i.subject}</a> : i.subject}</div>}
              <div className="whitespace-pre-wrap">{i.body}</div>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex gap-3">
        <a href={`/contacts/${id}/export`} className="rounded border px-3 py-2">{t.exportData}</a>
        {mayDelete && <form action={deleteContact.bind(null, id)}>
          <Submit className="rounded border border-red-600 px-3 py-2 text-red-600">{t.deleteContact}</Submit>
        </form>}
      </div>
    </div>
  );
}
