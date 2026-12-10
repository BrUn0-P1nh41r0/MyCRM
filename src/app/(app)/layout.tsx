import Link from "next/link";
import { getT } from "@/i18n";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="flex flex-1 flex-col">
      <nav className="flex gap-4 border-b border-zinc-200 px-6 py-3 dark:border-zinc-800">
        <Link href="/" className="font-semibold">{t.appName}</Link>
        <Link href="/pipeline">{t.pipeline}</Link>
        <Link href="/contacts">{t.contacts}</Link>
        <Link href="/quotes">{t.quotes}</Link>
        <Link href="/reports">{t.reports}</Link>
        <Link href="/automations">{t.automations}</Link>
        <Link href="/tasks">{t.tasks}</Link>
        <Link href="/calendar">{t.calendar}</Link>
        <Link href="/companies">{t.companies}</Link>
        <Link href="/settings" className="ml-auto">{t.settings}</Link>
      </nav>
      <div className="mx-auto w-full max-w-4xl flex-1 p-6">{children}</div>
    </div>
  );
}
