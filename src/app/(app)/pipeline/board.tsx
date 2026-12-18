"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { STAGE_DOT, STAGES, type Stage } from "@/lib/pipeline";
import { moveDeal, setHiddenStages } from "../actions";

export type BoardDeal = {
  id: string; title: string; stage: Stage; value_once: number; value_monthly: number; party: string;
};

export function Board({ deals, t, locale, initialHidden }: { deals: BoardDeal[]; t: Record<string, string>; locale: string; initialHidden: Stage[] }) {
  const [pending, start] = useTransition();
  // Column height = screen height minus where the board starts and the footer under it, so it fills the screen at any size.
  const boardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fit = () => {
      const el = boardRef.current;
      if (el) el.style.setProperty("--col-h", `${window.innerHeight - (el.getBoundingClientRect().top + window.scrollY) - (document.querySelector("footer")?.offsetHeight ?? 0) - 32}px`);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const [lostFor, setLostFor] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState(false);
  // Stages hidden by this user (saved on their profile). Hidden stages keep working through the "move to" selector.
  const [hidden, setHidden] = useState(initialHidden);
  const save = (next: Stage[]) => { setHidden(next); void setHiddenStages(next); };
  const toggle = (stage: Stage) => save(hidden.includes(stage) ? hidden.filter((x) => x !== stage) : [...hidden, stage]);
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
      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label={t.showStages}>
        {STAGES.map((stage) => {
          const off = hidden.includes(stage);
          return (
            <button key={stage} type="button" aria-pressed={!off} onClick={() => toggle(stage)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${off ? "border-zinc-800 text-zinc-500 line-through" : "border-zinc-600 text-zinc-200"}`}>
              <span className={`size-2 rounded-full ${off ? "bg-zinc-700" : STAGE_DOT[stage]}`} aria-hidden />
              {t[stage]} <span className="text-zinc-500">{deals.filter((d) => d.stage === stage).length}</span>
            </button>
          );
        })}
        {hidden.length > 0 && <button type="button" onClick={() => save([])} className="px-2 py-1 text-xs text-accent hover:underline">{t.showAll}</button>}
      </div>
      <div ref={boardRef} className={`flex gap-3 overflow-x-auto pb-2 ${pending ? "opacity-60" : ""}`}>
        {STAGES.filter((s) => !hidden.includes(s)).map((stage) => {
          const list = deals.filter((d) => d.stage === stage);
          return (
            <section
              key={stage}
              aria-label={t[stage]}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { const id = e.dataTransfer.getData("text/plain"); if (id) move(id, stage); }}
              className="flex max-h-[max(24rem,var(--col-h,calc(100dvh-28rem)))] w-72 shrink-0 flex-col rounded-xl border border-zinc-800 bg-zinc-900/50 p-2"
            >
              <h2 className="mb-2 flex items-center gap-2 px-1 text-sm font-semibold">
                <span className={`size-2 rounded-full ${STAGE_DOT[stage]}`} aria-hidden />
                <span className="min-w-0 truncate">{t[stage]}</span>
                <span className="ml-auto whitespace-nowrap text-xs font-normal text-zinc-500">{list.length ? `${list.length} · ${eur(list.reduce((n, d) => n + d.value_once, 0))}` : 0}</span>
              </h2>
              <ul className="flex min-h-8 flex-col gap-1.5 overflow-y-auto">
                {list.map((d) => (
                  <li key={d.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", d.id)}
                    className="cursor-grab rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-sm hover:border-zinc-600">
                    <Link href={`/deals/${d.id}`} draggable={false} className="block truncate font-medium">{d.title}</Link>
                    {d.party && <div className="truncate text-xs text-zinc-500">{d.party}</div>}
                    <div className="mt-0.5 truncate text-xs tabular-nums text-zinc-200">{eur(d.value_once)}{d.value_monthly > 0 && ` + ${eur(d.value_monthly)}${t.perMonth}`}</div>
                    <select aria-label={`${t.moveTo}: ${d.title}`} value={d.stage} onChange={(e) => move(d.id, e.target.value as Stage)}
                      className="-ml-1 mt-1 w-full rounded border border-transparent bg-transparent px-1 py-0 text-[11px] text-zinc-500 hover:border-zinc-700">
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
          <form onSubmit={(e) => { e.preventDefault(); move(lostFor, "lost", reason); }} className="flex w-80 flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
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
