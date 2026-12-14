"use client";

import { useRef } from "react";

// A button that opens a centred pop-up over the page (not full screen). Closes with Esc, the X, a click on the dimmed area, or when its form is submitted.
export function Modal({ button, title, closeLabel, className, children }: { button: React.ReactNode; title: string; closeLabel: string; className: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={className}>{button}</button>
      <dialog ref={ref} onSubmit={() => ref.current?.close()} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-zinc-100 backdrop:bg-black/60">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" aria-label={closeLabel} onClick={() => ref.current?.close()} className="-mr-2 -mt-1 rounded px-2 text-2xl leading-none text-zinc-400 hover:bg-zinc-800 hover:text-white">×</button>
        </div>
        {children}
      </dialog>
    </>
  );
}
