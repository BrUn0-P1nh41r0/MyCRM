"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";

// Links inline from md up; on phones a hamburger toggles a dropdown that closes on navigation.
export function NavMenu({ brand, children }: { brand: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === path;
  return (
    <nav className="sticky top-0 z-10 flex flex-wrap items-center gap-1 border-b border-zinc-800 bg-zinc-950/90 px-4 py-2.5 backdrop-blur md:px-6">
      {brand}
      <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpenFor(open ? null : path)}
        className="ml-auto rounded-md p-2 text-zinc-300 hover:bg-zinc-800 md:hidden">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          {open ? <path d="M4 4l12 12M16 4L4 16" /> : <path d="M3 5h14M3 10h14M3 15h14" />}
        </svg>
      </button>
      <div className={`${open ? "flex" : "hidden"} w-full flex-col gap-1 pt-2 md:flex md:w-auto md:flex-1 md:flex-row md:items-center md:pt-0`}>{children}</div>
    </nav>
  );
}
