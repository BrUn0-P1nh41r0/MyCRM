"use client";

import { usePathname } from "next/navigation";

// Pages are a readable 64rem column; the Projects board uses the whole screen width.
export function PageWidth({ children }: { children: React.ReactNode }) {
  const wide = usePathname().startsWith("/projects");
  return <div className={`mx-auto w-full flex-1 p-6 ${wide ? "" : "max-w-5xl"}`}>{children}</div>;
}
