"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { STAGES, type Stage } from "@/lib/pipeline";
import { moveDeal } from "../actions";

export type BoardDeal = {
  id: string; title: string; stage: Stage; value_once: number; value_monthly: number; party: string;
};

export function Board({ deals, t, locale }: { deals: BoardDeal[]; t: Record<string, string>; locale: string }) {
  const [pending, start] = useTransition();
  const [lostFor, setLostFor] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState(false);
  const eur = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

  function move(id: string, stage: Stage, lostReason: string | null = null) {
    if (stage === "lost" && lostReason === null) { setLostFor(id); setReason(""); setError(false); return; }
    start(async () => {
      const r = await moveDeal(id, stage, lostReason);
      if (r.error) setError(true); else setLostFor(null);
    });
  }

  return (
    <>
      <div className={`flex gap-3 overflow-x-auto pb-4 ${pending ? "opacity-60" : ""}`}>
        {STAGES.map((stage) => {
          const list = deals.filter((d) => d.stage === stage);
          return (
            <section
              key={stage}
              aria-label={t[stage]}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); if (id) move(id, stage); }}
              className="w-56 shrink-0 rounded border border-zinc-200 bg-zinc-50 p-2 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <h2 className="mb-2 flex justify-between text-sm font-semibold"><span>{t[stage]}</span><span className="text-zinc-500">{list.length}</span></h2>
              <ul className="flex min-h-12 flex-col gap-2">
                {list.map((d) => (
                  <li key={d.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", d.id)}
                    className="cursor-grab rounded border border-zinc-200 bg-white p-2 text-sm dark:border-zinc-700 dark:bg-zinc-950">
                    <Link href={`/deals/${d.id}`} draggable={false} className="font-medium">{d.title}</Link>
                    {d.party && <div className="text-xs text-zinc-500">{d.party}</div>}
                    <div className="text-xs">{eur(d.value_once)}{d.value_monthly > 0 && ` + ${eur(d.value_monthly)}${t.perMonth}`}</div>
                    <select aria-label={`${t.moveTo}: ${d.title}`} value={d.stage} onChange={(e) => move(d.id, e.target.value as Stage)}
                      className="mt-1 w-full rounded border border-zinc-300 text-xs dark:border-zinc-700 dark:bg-zinc-900">
                      {STAGES.map((s) => <option key={s} value={s}>{t[s]}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {lostFor && (
        <div role="dialog" aria-modal="true" aria-label={t.lostReason} className="fixed inset-0 flex items-center justify-center bg-black/40">
          <form onSubmit={(e) => { e.preventDefault(); move(lostFor, "lost", reason); }} className="flex w-80 flex-col gap-3 rounded bg-white p-4 dark:bg-zinc-900">
            <label className="font-semibold" htmlFor="lost-reason">{t.lostReason}</label>
            <input id="lost-reason" autoFocus required value={reason} onChange={(e) => setReason(e.target.value)} className="rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950" />
            {error && <p className="text-sm text-red-600">{t.lostReasonRequired}</p>}
            <div className="flex gap-2">
              <button className="rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.save}</button>
              <button type="button" onClick={() => setLostFor(null)} className="rounded border px-3 py-2">{t.cancel}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
