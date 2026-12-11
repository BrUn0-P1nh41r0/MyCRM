import Link from "next/link";
import { getT } from "@/i18n";
import { NavLink } from "./nav-link";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="flex flex-1 flex-col">
      <nav className="sticky top-0 z-10 flex items-center gap-1 overflow-x-auto whitespace-nowrap border-b border-zinc-800 bg-zinc-950/80 px-4 py-2.5 backdrop-blur sm:px-6">
        <Link href="/" className="mr-3 flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-6 place-items-center rounded-md bg-accent text-xs font-bold text-white">M</span>{t.appName}
        </Link>
        <NavLink href="/pipeline">{t.pipeline}</NavLink>
        <NavLink href="/contacts">{t.contacts}</NavLink>
        <NavLink href="/quotes">{t.quotes}</NavLink>
        <NavLink href="/reports">{t.reports}</NavLink>
        <NavLink href="/automations">{t.automations}</NavLink>
        <NavLink href="/tasks">{t.tasks}</NavLink>
        <NavLink href="/calendar">{t.calendar}</NavLink>
        <NavLink href="/companies">{t.companies}</NavLink>
        <NavLink href="/settings" className="ml-auto">{t.settings}</NavLink>
      </nav>
      <div className="mx-auto w-full max-w-5xl flex-1 p-6">{children}</div>
    </div>
  );
}
