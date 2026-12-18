"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

// Puts typed values back into a form after the server refused it (React empties the form once the action ends).
function restore(form: HTMLFormElement, saved: [string, string][]) {
  for (const [name, value] of saved) {
    const el = form.elements.namedItem(name);
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) || el.value === value) continue;
    const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value); // the native setter, so React notices the change
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  }
}

// What the last submitted pop-up held. Module level, not a ref: the page can remount while it reloads (loading screens), which empties refs.
let sent: { title: string; values: [string, string][] } | null = null;

// A centred pop-up over the page (not full screen). Closes with Esc, the X, a click on the dimmed area, or when its form is submitted.
// If the server comes back with `?error=` the pop-up opens again with what was typed and the matching message from `errors` ("*" = any other).
// `keepOpen`: never closes on submit, for a form that shows its own error (a successful one leaves the page).
export function Dialog({ dialogRef, title, closeLabel, keepOpen, errors, children }: { dialogRef: React.RefObject<HTMLDialogElement | null>; title: string; closeLabel: string; keepOpen?: boolean; errors?: Record<string, string>; children: React.ReactNode }) {
  const code = useSearchParams().get("error");
  const [failed, setFailed] = useState(false); // the message only shows after a refused submit, not for an old ?error= in the address
  const reopen = () => {
    const d = dialogRef.current, last = sent;
    if (!last || last.title !== title || !d || d.open || !errors || !new URLSearchParams(location.search).has("error")) return;
    sent = null;
    setFailed(true);
    d.showModal();
    setTimeout(() => { const f = d.querySelector("form"); if (f) restore(f, last.values); }, 60);
  };
  // A refusal is noticed when `?error=` shows up in the address after a submit. The old one is taken out of the address on submit,
  // so a refusal that comes back to the very same address still counts as a change.
  useEffect(reopen);
  return (
    <dialog ref={dialogRef} onClick={(e) => { if (e.target === dialogRef.current) dialogRef.current?.close(); }}
      onSubmit={(e) => {
        if (keepOpen) return;
        const form = e.target as HTMLFormElement;
        sent = { title, values: [...new FormData(form)].filter(([, v]) => typeof v === "string") as [string, string][] };
        setFailed(false);
        const u = new URL(location.href);
        if (u.searchParams.has("error")) { u.searchParams.delete("error"); history.replaceState(null, "", u); }
        dialogRef.current?.close();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-zinc-100 backdrop:bg-black/60">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button type="button" aria-label={closeLabel} onClick={() => dialogRef.current?.close()} className="-mr-2 -mt-1 rounded px-2 text-2xl leading-none text-zinc-400 hover:bg-zinc-800 hover:text-white">×</button>
      </div>
      {failed && code && errors && <p role="alert" className="mb-3 text-sm text-red-600">{errors[code] ?? errors["*"]}</p>}
      {children}
    </dialog>
  );
}

// A button that opens a Dialog.
export function Modal({ button, title, closeLabel, className, keepOpen, errors, children }: { button: React.ReactNode; title: string; closeLabel: string; className: string; keepOpen?: boolean; errors?: Record<string, string>; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={className}>{button}</button>
      <Dialog dialogRef={ref} title={title} closeLabel={closeLabel} keepOpen={keepOpen} errors={errors}>{children}</Dialog>
    </>
  );
}
