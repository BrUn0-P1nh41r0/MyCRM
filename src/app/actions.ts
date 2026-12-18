"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { locales, type Locale } from "@/i18n";
import { createClient } from "@/lib/supabase/server";

export async function setLocale(locale: Locale) {
  if (!locales.includes(locale)) return;
  (await cookies()).set("lang", locale, { path: "/", maxAge: 60 * 60 * 24 * 365 });
  // Stay on the page you were on (the address you came from, same site only).
  const h = await headers();
  let to = "/"; // only a path with a single leading slash is accepted, never //other-site
  try { const u = new URL(h.get("referer") ?? ""); if (u.host === h.get("host") && /^\/(?![/\\])/.test(u.pathname)) to = u.pathname + u.search; } catch { /* no referer: Home */ }
  redirect(to);
}

export async function signIn(_: unknown, formData: FormData) {
  const { error } = await (await createClient()).auth.signInWithPassword({
    email: String(formData.get("email")),
    password: String(formData.get("password")),
  });
  if (error) return { error: true };
  redirect("/");
}

export async function signOut() {
  await (await createClient()).auth.signOut();
  redirect("/login");
}
