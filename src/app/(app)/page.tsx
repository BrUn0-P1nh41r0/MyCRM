import { locales, getLocale, getT } from "@/i18n";
import { createClient } from "@/lib/supabase/server";
import { setLocale, signOut } from "../actions";

export default async function Home() {
  const [t, locale, supabase] = await Promise.all([getT(), getLocale(), createClient()]);
  const { data } = await supabase.auth.getClaims();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6">
      <h1 className="text-2xl font-semibold">
        {t.welcome}, {String(data?.claims.email ?? "")}
      </h1>
      <div className="flex items-center gap-2">
        <span>{t.language}:</span>
        {locales.map((l) => (
          <form key={l} action={setLocale.bind(null, l)}>
            <button className={l === locale ? "font-bold underline" : ""}>{l}</button>
          </form>
        ))}
      </div>
      <form action={signOut}>
        <button className="rounded border px-3 py-2">{t.signOut}</button>
      </form>
    </main>
  );
}
