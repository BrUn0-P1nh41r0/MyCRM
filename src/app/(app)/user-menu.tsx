"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

// The person's name in the top bar; clicking it opens Settings and Log out. Closes on Esc, a click outside, or a page change.
export function UserMenu({ name, settings, signOutForm }: { name: string; settings: string; signOutForm: React.ReactNode }) {
  const path = usePathname();
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === path;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpenFor(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenFor(null); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div ref={box} className="relative lg:ml-auto">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpenFor(open ? null : path)}
        className="flex max-w-full items-center gap-1.5 rounded-md px-2.5 py-2 text-sm text-zinc-400 hover:bg-zinc-800 hover:text-white lg:py-1.5">
        <span className="truncate">{name}</span>
        <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="shrink-0"><path d="M3 4.5l3 3 3-3" /></svg>
      </button>
      {open && (
        <div role="menu" className="mt-1 flex min-w-40 flex-col rounded-lg border border-zinc-800 bg-zinc-900 p-1 text-sm shadow-lg lg:absolute lg:right-0 lg:top-full lg:z-40">
          <Link role="menuitem" href="/settings" className="rounded-md px-3 py-2 hover:bg-zinc-800">{settings}</Link>
          <div role="menuitem" className="[&_button]:w-full [&_button]:rounded-md [&_button]:px-3 [&_button]:py-2 [&_button]:text-left [&_button]:hover:bg-zinc-800">{signOutForm}</div>
        </div>
      )}
    </div>
  );
}
