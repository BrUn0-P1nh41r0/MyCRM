"use client";

import { useActionState } from "react";
import { signIn } from "../actions";

export function LoginForm({ t }: { t: { email: string; password: string; signIn: string; invalid: string } }) {
  const [state, action, pending] = useActionState(signIn, null);
  const input = "w-full rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";
  return (
    <form action={action} className="flex w-80 flex-col gap-3">
      <input name="email" type="email" required placeholder={t.email} className={input} />
      <input name="password" type="password" required placeholder={t.password} className={input} />
      {state?.error && <p className="text-sm text-red-600">{t.invalid}</p>}
      <button disabled={pending} className="rounded bg-black px-3 py-2 text-white disabled:opacity-50 dark:bg-white dark:text-black">
        {t.signIn}
      </button>
    </form>
  );
}
