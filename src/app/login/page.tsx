import { getT } from "@/i18n";
import { LoginForm } from "./form";

export default async function LoginPage() {
  const t = await getT();
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6">
      <h1 className="text-2xl font-semibold">{t.appName}</h1>
      <LoginForm t={t} />
    </main>
  );
}
