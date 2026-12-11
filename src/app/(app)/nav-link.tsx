"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, className = "", children }: { href: string; className?: string; children: React.ReactNode }) {
  const path = usePathname();
  const active = href === "/" ? path === "/" : path === href || path.startsWith(href + "/");
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`shrink-0 rounded-md px-2.5 py-1.5 text-sm ${active ? "bg-accent/15 text-white" : "text-zinc-400 hover:bg-zinc-800 hover:text-white"} ${className}`}>
      {children}
    </Link>
  );
}
