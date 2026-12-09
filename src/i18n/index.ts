import { cookies } from "next/headers";

const dictionaries = {
  "pt-PT": {
    appName: "MyCRM",
    signIn: "Entrar",
    signOut: "Sair",
    email: "Email",
    password: "Palavra-passe",
    welcome: "Bem-vindo",
    invalid: "Email ou palavra-passe inválidos.",
    language: "Idioma",
  },
  en: {
    appName: "MyCRM",
    signIn: "Sign in",
    signOut: "Sign out",
    email: "Email",
    password: "Password",
    welcome: "Welcome",
    invalid: "Invalid email or password.",
    language: "Language",
  },
} as const;

export type Locale = keyof typeof dictionaries;
export const locales = Object.keys(dictionaries) as Locale[];

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get("lang")?.value;
  return locales.includes(value as Locale) ? (value as Locale) : "pt-PT";
}

export async function getT() {
  return dictionaries[await getLocale()];
}
