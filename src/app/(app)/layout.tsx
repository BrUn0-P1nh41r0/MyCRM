import Link from "next/link";
import { getLocale, getT, locales } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { setLocale, signOut } from "../actions";
import { Submit } from "./submit";
import { UserMenu } from "./user-menu";
import { NavLink } from "./nav-link";
import { NavMenu } from "./nav-menu";
import { PageWidth } from "./page-width";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const { data } = await supabase.auth.getClaims();
  const { data: me } = await supabase.from("profiles").select("full_name").maybeSingle(); // row-level security: only your own row
  const name = me?.full_name || String(data?.claims.email ?? "").split("@")[0];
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
        <NavLink href="/calendar">{t.calendar}</NavLink>
        <NavLink href="/companies">{t.companies}</NavLink>
        <UserMenu name={name} settings={t.settings} signOutForm={<form action={signOut}><Submit>{t.signOut}</Submit></form>} />
      </NavMenu>
      <PageWidth>{children}</PageWidth>
      <footer className="flex items-center justify-end gap-2 px-6 pb-4 text-sm text-zinc-500">
        <span>{t.language}:</span>
        {locales.map((l) => (
          <form key={l} action={setLocale.bind(null, l)}>
            <button className={l === locale ? "font-bold text-white underline" : ""}>{l}</button>
          </form>
        ))}
      </footer>
    </div>
  );
}
