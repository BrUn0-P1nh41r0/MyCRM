import { getT } from "@/i18n";
import { STAGES } from "@/lib/pipeline";
import { canDelete } from "@/lib/role";
import { createClient } from "@/lib/supabase/server";
import { createAutomation, deleteAutomation } from "./actions";
import { Submit } from "@/app/(app)/submit";
import { Modal } from "../modal";

const input = "rounded border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

export default async function Automations() {
  const t = await getT();
  const tr = t as unknown as Record<string, string>;
  const supabase = await createClient();
  const mayDelete = await canDelete(supabase);
  const { data } = await supabase.from("automations").select("id,trigger,stage,days,title").order("created_at");
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{t.automations}</h1>
        <Modal errors={{ "*": t.projectError }} button={`+ ${t.newAutomation}`} title={t.newAutomation} closeLabel={t.cancel} className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white hover:bg-accent-hover">
          <form action={createAutomation} className="grid grid-cols-2 gap-2">
            <select name="trigger" aria-label={t.automations} className={input}>
              <option value="enter">{t.trigEnter}</option>
              <option value="stale">{t.trigStale}</option>
            </select>
            <select name="stage" aria-label={t.stage} className={input}>{STAGES.map((s) => <option key={s} value={s}>{tr[s]}</option>)}</select>
            <input name="title" required placeholder={t.autoWhat} className={input} />
            <input name="days" type="number" min={0} max={365} defaultValue={3} required aria-label={t.autoDays} title={t.autoDays} className={input} />
            <Submit className="col-span-2 rounded-lg bg-accent px-3 py-2 font-medium text-white hover:bg-accent-hover">{t.create}</Submit>
          </form>
        </Modal>
      </div>
      <p className="text-zinc-500">{t.autoHelp}</p>
      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {data?.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-4 py-2">
            <span>{a.trigger === "enter" ? t.trigEnter : t.trigStale}: <b>{tr[a.stage]}</b> · {a.days} {a.days === 1 ? t.day : t.days} → {a.title}</span>
            {mayDelete && <form action={deleteAutomation.bind(null, a.id)}><Submit className="text-red-600">{t.delete}</Submit></form>}
          </li>
        ))}
      </ul>
      {!data?.length && <p className="text-zinc-500">{t.noResults}</p>}
    </div>
  );
}
