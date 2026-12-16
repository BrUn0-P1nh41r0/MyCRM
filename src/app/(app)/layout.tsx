import Link from "next/link";
import { getT } from "@/i18n";
import { NavLink } from "./nav-link";
import { NavMenu } from "./nav-menu";
import { PageWidth } from "./page-width";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="flex flex-1 flex-col">
      <NavMenu brand={(
        <Link href="/" className="mr-3 flex shrink-0 items-center gap-2 font-semibold tracking-tight">
          <span className="grid size-6 place-items-center rounded-md bg-accent text-xs font-bold text-white">M</span>{t.appName}
        </Link>
      )}>
        <NavLink href="/pipeline">{t.pipeline}</NavLink>
        <NavLink href="/contacts">{t.contacts}</NavLink>
        <NavLink href="/projects">{t.projects}</NavLink>
        <NavLink href="/quotes">{t.quotes}</NavLink>
        <NavLink href="/reports">{t.reports}</NavLink>
        <NavLink href="/automations">{t.automations}</NavLink>
        <NavLink href="/tasks">{t.tasks}</NavLink>
        <NavLink href="/my-tasks">{t.myTasks}</NavLink>
        <NavLink href="/calendar">{t.calendar}</NavLink>
        <NavLink href="/companies">{t.companies}</NavLink>
        <NavLink href="/settings" className="lg:ml-auto">{t.settings}</NavLink>
      </NavMenu>
      <PageWidth>{children}</PageWidth>
    </div>
  );
}
