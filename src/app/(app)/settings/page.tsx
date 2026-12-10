import { getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { saveSettings } from "./actions";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const [{ error, saved }, t] = await Promise.all([searchParams, getT()]);
  const { data: o } = await (await createClient()).from("organizations").select("*").limit(1).single();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{t.companyDetails}</h1>
      {error === "nif" && <p className="text-sm text-red-600">{t.invalidNif}</p>}
      {error === "1" && <p className="text-sm text-red-600">{t.quoteNotOk}</p>}
      {saved && <p className="text-sm text-green-700">{t.saved}</p>}
      <form action={saveSettings} className="grid grid-cols-2 gap-2">
        <input name="name" required defaultValue={o?.name ?? ""} placeholder={t.name} aria-label={t.name} className={input} />
        <input name="legal_name" defaultValue={o?.legal_name ?? ""} placeholder={t.legalName} aria-label={t.legalName} className={input} />
        <input name="nif" defaultValue={o?.nif ?? ""} placeholder={t.nif} aria-label={t.nif} className={input} />
        <input name="iban" defaultValue={o?.iban ?? ""} placeholder={t.iban} aria-label={t.iban} className={input} />
        <input name="address" defaultValue={o?.address ?? ""} placeholder={t.address} aria-label={t.address} className={`${input} col-span-2`} />
        <input name="email" type="email" defaultValue={o?.email ?? ""} placeholder={t.email} aria-label={t.email} className={input} />
        <input name="phone" defaultValue={o?.phone ?? ""} placeholder={t.phone} aria-label={t.phone} className={input} />
        <input name="website" defaultValue={o?.website ?? ""} placeholder={t.website} aria-label={t.website} className={`${input} col-span-2`} />
        <button className="col-span-2 rounded bg-black px-3 py-2 text-white dark:bg-white dark:text-black">{t.save}</button>
      </form>
    </div>
  );
}
