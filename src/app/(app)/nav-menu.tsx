"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";

// Links inline from md up; on phones a hamburger toggles a dropdown that closes on navigation.
export function NavMenu({ brand, children }: { brand: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === path;
  return (
    <nav className="sticky top-0 z-10 flex items-center gap-1 border-b border-zinc-800 bg-zinc-950 px-4 pb-2.5 pt-[calc(env(safe-area-inset-top)+0.625rem)] pointer-coarse:min-[700px]:pt-[calc(env(safe-area-inset-top)+1.5rem)] lg:px-6">
      {brand}
      <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpenFor(open ? null : path)}
        className="relative z-40 ml-auto rounded-md p-2 text-zinc-300 hover:bg-zinc-800 lg:hidden">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          {open ? <path d="M4 4l12 12M16 4L4 16" /> : <path d="M3 5h14M3 10h14M3 15h14" />}
        </svg>
      </button>
      {/* backdrop (phones only); no blur on the nav itself on phones so the fixed drawer is viewport-relative */}
      <div onClick={() => setOpenFor(null)} aria-hidden
        className={`fixed inset-0 z-20 bg-black/30 backdrop-blur-[2px] transition-opacity lg:hidden ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} />
      <div className={`fixed inset-y-0 right-0 z-30 flex w-64 flex-col gap-1 overflow-y-auto border-l border-zinc-800 bg-zinc-950 p-4 pt-[calc(env(safe-area-inset-top)+4rem)] transition-transform duration-200 lg:static lg:z-auto lg:w-auto lg:flex-1 lg:translate-x-0 lg:flex-row lg:items-center lg:overflow-visible lg:border-0 lg:bg-transparent lg:p-0 ${open ? "translate-x-0" : "invisible translate-x-full lg:visible"}`}>{children}</div>
    </nav>
  );
}
