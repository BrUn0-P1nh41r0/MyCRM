"use client";

import { fmtDate, fmtDateTime } from "@/lib/dates";
import { useActionState } from "react";
import { createApiToken, revokeApiToken } from "./staff-actions";
import { Submit } from "@/app/(app)/submit";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
type Row = { id: string; name: string; who: string; expires_at: string; last_used_at: string | null };

export function ApiTokens({ staff, tokens, t }: { staff: { id: string; email: string }[]; tokens: Row[]; t: Record<string, string> }) {
  const [state, action, pending] = useActionState(createApiToken, {} as { token?: string; error?: boolean });
  const when = (d: string | null) => (d ? fmtDateTime(d) : t.never);
  return (
    <>
      <p className="text-sm text-zinc-500">{t.apiTokensHint}</p>
      <ul>{tokens.map((k) => (
        <li key={k.id} className="flex justify-between gap-2 border-b border-zinc-200 py-1 dark:border-zinc-800">
          <span>{k.name} <span className="text-xs text-zinc-500">· {k.who} · {t.lastUsed}: {when(k.last_used_at)} · {t.expires}: {fmtDate(k.expires_at)}</span></span>
          <form action={revokeApiToken.bind(null, k.id)}><Submit className="text-red-600">{t.revoke}</Submit></form>
        </li>
      ))}</ul>
      {staff.length === 0 ? <p className="text-sm text-zinc-500">{t.noStaffForToken}</p> : (
        <form action={action} className="grid grid-cols-2 gap-2">
          <input name="name" required maxLength={80} placeholder={t.tokenName} aria-label={t.tokenName} className={input} />
          <select name="user_id" aria-label={t.team} className={input}>{staff.map((m) => <option key={m.id} value={m.id}>{m.email}</option>)}</select>
          <button disabled={pending} className="col-span-2 rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">{t.createToken}</button>
        </form>
      )}
      {state.error && <p role="alert" className="text-sm text-red-600">{t.staff_error}</p>}
      {state.token && (
        <div className="rounded-lg border border-amber-400 p-3 text-sm">
          <p className="mb-1">{t.tokenShownOnce}</p>
          <code className="block break-all select-all rounded bg-zinc-900 p-2">{state.token}</code>
        </div>
      )}
    </>
  );
}
