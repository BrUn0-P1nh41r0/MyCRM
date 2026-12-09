"use client";

import { useActionState } from "react";
import { importContacts } from "../actions";

export function ImportForm({ t }: { t: Record<string, string> }) {
  const [r, action, pending] = useActionState(importContacts, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="file" name="file" accept=".csv,text/csv" required />
      <button disabled={pending} className="rounded border px-3 py-1">{t.importCsv}</button>
      {r && "created" in r && (
        <span className="text-sm">{t.importResult}: {r.created} {t.created}, {r.updated} {t.updated}, {r.skipped} {t.skipped}</span>
      )}
    </form>
  );
}
