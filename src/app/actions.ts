"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { locales, type Locale } from "@/i18n";
import { createClient } from "@/lib/supabase/server";

export async function setLocale(locale: Locale) {
  if (!locales.includes(locale)) return;
  (await cookies()).set("lang", locale, { path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect("/");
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
