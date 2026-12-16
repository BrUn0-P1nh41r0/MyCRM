"use client";

import { useActionState } from "react";
import { createCompany } from "../actions";

export function CompanyForm({ t }: { t: Record<string, string> }) {
  const [state, action, pending] = useActionState(createCompany, null);
  const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
  return (
    <form action={action} className="grid grid-cols-2 gap-2">
      <h2 className="col-span-2 font-semibold">{t.newCompany}</h2>
      <input name="name" defaultValue={state?.values?.name} required placeholder={t.name} className={input} />
      <input name="nif" defaultValue={state?.values?.nif} placeholder={t.nif} title={t.nifGeneric} className={input} inputMode="numeric" />
      <input name="email" defaultValue={state?.values?.email} type="email" placeholder={t.email} className={input} />
      <input name="phone" defaultValue={state?.values?.phone} placeholder={t.phone} className={input} />
      <input name="website" defaultValue={state?.values?.website} placeholder={t.website} className={input} />
      <input name="country" defaultValue={state?.values?.country ?? "PT"} maxLength={2} placeholder={t.country} className={input} />
      <input name="address" defaultValue={state?.values?.address} placeholder={t.address} className={`${input} col-span-2`} />
      {state?.error && <p className="col-span-2 text-sm text-red-600">{t[state.error]}</p>}
      <button disabled={pending} className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover disabled:opacity-50">{t.create}</button>
    </form>
  );
}
