import Link from "next/link";
import { clientList, NO_CLIENT } from "@/lib/clients";

// The client list on the left of Pipeline and Tasks, styled like the project list. The choice lives in the URL (?client=).
export function ClientSidebar({ path, items, current, labels }: {
  path: string; items: Parameters<typeof clientList>[0]; current: string | undefined;
  labels: { clients: string; allClients: string; noClient: string };
}) {
  const { total, none, clients } = clientList(items);
  const rows = [
    { key: undefined, name: labels.allClients, count: total },
    ...clients,
    ...(none === null ? [] : [{ key: NO_CLIENT, name: labels.noClient, count: none }]),
  ];
  return (
    <aside className="lg:w-56 lg:shrink-0">
      <h2 className="mb-2 px-1 text-sm font-semibold text-zinc-400">{labels.clients}</h2>
      <nav className="flex gap-1 overflow-x-auto lg:flex-col">
        {rows.map((r) => {
          const active = r.key === current;
          return (
            <Link key={r.key ?? "all"} href={r.key ? `${path}?client=${encodeURIComponent(r.key)}` : path} aria-current={active ? "page" : undefined}
              className={`flex shrink-0 items-center justify-between gap-3 whitespace-nowrap rounded-md px-2.5 py-1.5 text-sm ${active ? "bg-accent/15 text-white" : "text-zinc-400 hover:bg-zinc-800 hover:text-white"}`}>
              <span className="max-w-48 truncate">{r.name}</span>
              {r.count > 0 && <span className="text-xs text-zinc-500">{r.count}</span>}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
