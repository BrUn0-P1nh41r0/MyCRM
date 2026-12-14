"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SidebarLink({ href, name, count }: { href: string; name: string; count: number }) {
  const active = usePathname() === href;
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`flex shrink-0 items-center justify-between gap-3 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm ${active ? "bg-accent/15 text-white" : "text-zinc-400 hover:bg-zinc-800 hover:text-white"}`}>
      <span className="truncate">{name}</span>
      {count > 0 && <span className="text-xs text-zinc-500">{count}</span>}
    </Link>
  );
}
