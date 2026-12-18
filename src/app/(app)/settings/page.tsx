import { fmtDateTime } from "@/lib/dates";
import { getT } from "@/i18n";
import { getConnection } from "@/lib/mail";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { adminClient, adminConfigured } from "@/lib/supabase/admin";
import { createTemplate, deleteTemplate, disconnectMail, syncNow } from "../mail-actions";
import { restoreBackup, saveName, saveSettings } from "./actions";
import { ApiTokens } from "./api-tokens";
import { tokenExpiry } from "@/lib/api-token";
import { changePassword, createStaff, removeStaff } from "./staff-actions";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Settings({ searchParams }: { searchParams: Promise<{ nameerror?: string; namesaved?: string; error?: string; saved?: string; mail?: string; synced?: string; more?: string; staff?: string; restore?: string }> }) {
  const [{ nameerror, namesaved, error, saved, mail, synced, more, staff, restore }, t] = await Promise.all([searchParams, getT()]);
  const supabase = await createClient();
  const [{ data: o }, conn, { data: templates }] = await Promise.all([
    supabase.from("organizations").select("*").limit(1).single(),
    getConnection(supabase),
    supabase.from("email_templates").select("id,name,channel").order("name"),
  ]);
  const tr = t as unknown as Record<string, string>;
  const { data: { user } } = await supabase.auth.getUser();
  const myName = (await supabase.from("profiles").select("full_name").maybeSingle()).data?.full_name ?? "";
  const { data: members } = await supabase.from("memberships").select("user_id,role").order("created_at");
  const mayDelete = await canDelete(supabase);
  const isOwner = !!members?.some((m) => m.user_id === user?.id && m.role === "owner");
  const team = isOwner && adminConfigured()
    ? await Promise.all((members ?? []).map(async (m) => ({ ...m, email: (await adminClient().auth.admin.getUserById(m.user_id)).data.user?.email ?? m.user_id })))
    : [];
  const { data: tokenRows } = isOwner && adminConfigured()
    ? await adminClient().from("api_tokens").select("id,name,user_id,created_at,last_used_at").eq("organization_id", o?.id ?? "").order("created_at")
    : { data: [] };
  const staffMsg = staff ? tr[`staff_${staff}`] : null;
  const mailMsg = mail === "connected" ? t.mailConnected : mail === "disconnected" ? t.mailDisconnected : mail === "reconnect" ? t.mailReconnect : mail === "notConnected" ? t.mailNotConnected : mail ? t.mailError : null;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{t.yourName}</h1>
      {namesaved && <p className="text-sm text-green-700">{t.saved}</p>}
      {nameerror && <p role="alert" className="text-sm text-red-600">{t.projectError}</p>}
      <form action={saveName} className="flex gap-2">
        <input name="full_name" defaultValue={myName} maxLength={80} placeholder={t.yourName} aria-label={t.yourName} className={`${input} min-w-0 flex-1`} />
        <Submit className="rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.save}</Submit>
      </form>

      <h1 className="mt-6 text-2xl font-semibold">{t.companyDetails}</h1>
      {error === "nif" && <p className="text-sm text-red-600">{t.invalidNif}</p>}
      {error === "1" && <p className="text-sm text-red-600">{t.quoteNotOk}</p>}
      {saved && <p className="text-sm text-green-700">{t.saved}</p>}
      {isOwner && <form action={saveSettings} className="grid grid-cols-2 gap-2">
        <input name="name" required defaultValue={o?.name ?? ""} placeholder={t.name} aria-label={t.name} className={input} />
        <input name="legal_name" defaultValue={o?.legal_name ?? ""} placeholder={t.legalName} aria-label={t.legalName} className={input} />
        <input name="nif" defaultValue={o?.nif ?? ""} placeholder={t.nif} aria-label={t.nif} className={input} />
        <input name="iban" defaultValue={o?.iban ?? ""} placeholder={t.iban} aria-label={t.iban} className={input} />
        <input name="address" defaultValue={o?.address ?? ""} placeholder={t.address} aria-label={t.address} className={`${input} col-span-2`} />
        <input name="email" type="email" defaultValue={o?.email ?? ""} placeholder={t.email} aria-label={t.email} className={input} />
        <input name="phone" defaultValue={o?.phone ?? ""} placeholder={t.phone} aria-label={t.phone} className={input} />
        <input name="website" defaultValue={o?.website ?? ""} placeholder={t.website} aria-label={t.website} className={`${input} col-span-2`} />
        <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.save}</Submit>
      </form>}

      <h2 className="mt-6 text-xl font-semibold">{t.mailbox}</h2>
      {mailMsg && <p className={`text-sm ${mail === "connected" || mail === "disconnected" ? "text-green-700" : "text-red-600"}`}>{mailMsg}</p>}
      {synced !== undefined && <p className="text-sm text-green-700">{synced} {t.imported}. {more && t.moreToImport}</p>}
      {conn ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm">{t.connectedAs} <b>{conn.email}</b> · {t.lastSynced}: {conn.last_synced_at ? fmtDateTime(conn.last_synced_at) : t.never}</p>
          <p className="text-sm text-zinc-500">{t.syncNote}</p>
          <div className="flex gap-2">
            <form action={syncNow}><Submit className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.syncNow}</Submit></form>
            <form action={disconnectMail}><Submit className="rounded border border-red-600 px-3 py-2 text-sm text-red-600">{t.disconnectMailbox}</Submit></form>
          </div>
        </div>
      ) : <a href="/api/google/connect" className="w-fit rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.connectMailbox}</a>}

      <h2 className="mt-6 text-xl font-semibold">{t.templates}</h2>
      <p className="text-sm text-zinc-500">{t.templateHint}</p>
      <ul>{templates?.map((x) => (
        <li key={x.id} className="flex justify-between border-b border-zinc-200 py-1 dark:border-zinc-800"><span>{x.name} <span className="text-xs text-zinc-500">· {x.channel === "whatsapp" ? t.whatsapp : t.email}</span></span>
          {mayDelete && <form action={deleteTemplate.bind(null, x.id)}><Submit aria-label={tr.delete} className="text-red-600">×</Submit></form>}</li>
      ))}</ul>
      <form action={createTemplate} className="grid grid-cols-1 gap-2">
        <input name="name" required placeholder={t.templateName} aria-label={t.templateName} className={input} />
        <select name="channel" aria-label={t.channel} className={input}><option value="email">{t.email}</option><option value="whatsapp">{t.whatsapp}</option></select>
        <input name="subject" placeholder={`${t.subject} (${t.email})`} aria-label={t.subject} className={input} />
        <textarea name="body" required rows={4} placeholder={t.message} aria-label={t.message} className={input} />
        <Submit className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.newTemplate}</Submit>
      </form>

      {mayDelete && <>
        <h2 className="mt-6 text-xl font-semibold">{t.backup}</h2>
        <p className="text-sm text-zinc-500">{t.backupHint}</p>
        <a href="/settings/backup" className="w-fit rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.downloadBackup}</a>
        {restore && <p className={`text-sm ${restore === "ok" ? "text-green-700" : "text-red-600"}`}>{tr[`restore_${restore}`]}</p>}
        <form action={restoreBackup} className="flex flex-wrap items-center gap-2">
          <input type="file" name="file" accept=".json,application/json" required aria-label={t.restoreBackup} className="text-sm" />
          <Submit className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.restoreBackup}</Submit>
        </form>
        <p className="text-sm text-zinc-500">{t.restoreHint}</p>
      </>}

      <h2 className="mt-6 text-xl font-semibold">{t.team}</h2>
      {staffMsg && <p className={`text-sm ${["created", "removed", "pwchanged"].includes(staff!) ? "text-green-700" : "text-red-600"}`}>{staffMsg}</p>}
      {isOwner && (adminConfigured() ? (
        <>
          <ul>{team.map((m) => (
            <li key={m.user_id} className="flex justify-between border-b border-zinc-200 py-1 dark:border-zinc-800"><span>{m.email} <span className="text-xs text-zinc-500">· {m.role === "owner" ? t.owner : t.staffRole}</span></span>
              {m.role !== "owner" && <form action={removeStaff.bind(null, m.user_id)}><Submit className="text-red-600">{t.delete}</Submit></form>}</li>
          ))}</ul>
          <form action={createStaff} className="grid grid-cols-2 gap-2">
            <input name="email" type="email" required placeholder={t.email} aria-label={t.email} className={input} />
            <input name="password" type="text" required minLength={8} placeholder={t.tempPassword} aria-label={t.tempPassword} autoComplete="off" className={input} />
            <Submit className="col-span-2 rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.createStaff}</Submit>
          </form>
          <p className="text-sm text-zinc-500">{t.staffHint}</p>
        </>
      ) : <p className="text-sm text-zinc-500">{t.staffNotConfigured}</p>)}
      {isOwner && adminConfigured() && <>
        <h2 className="mt-6 text-xl font-semibold">{t.apiTokens}</h2>
        <ApiTokens t={tr} staff={team.filter((m) => m.role === "member").map((m) => ({ id: m.user_id, email: m.email }))}
          tokens={(tokenRows ?? []).map((k) => ({ id: k.id, name: k.name, who: team.find((m) => m.user_id === k.user_id)?.email ?? "", expires_at: tokenExpiry(k.created_at).toISOString(), last_used_at: k.last_used_at }))} />
      </>}
      <form action={changePassword} className="grid grid-cols-2 gap-2">
        <input name="password" type="password" required minLength={8} placeholder={t.newPassword} aria-label={t.newPassword} autoComplete="new-password" className={input} />
        <Submit className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.changePassword}</Submit>
      </form>
    </div>
  );
}
