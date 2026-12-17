// Who a deal or task belongs to, for the client list on Pipeline and Tasks: its company, else its person's company, else the person.
export type Client = { key: string; name: string };
type One<T> = T | T[] | null | undefined;
export type Party = { companies?: One<{ id: string; name: string }>; contacts?: One<{ id: string; full_name: string; companies?: One<{ id: string; name: string }> }> };

const one = <T>(v: One<T>) => (Array.isArray(v) ? v[0] : v) ?? null;

export function clientOf(p: Party | null | undefined): Client | null {
  const contact = one(p?.contacts), company = one(p?.companies) ?? one(contact?.companies);
  if (company) return { key: `company:${company.id}`, name: company.name };
  if (contact) return { key: `contact:${contact.id}`, name: contact.full_name };
  return null;
}

export const NO_CLIENT = "none";

export function clientList(items: { client: Client | null; open: boolean }[]) {
  const by = new Map<string, Client & { count: number }>();
  let none = 0, hasNone = false, total = 0;
  for (const { client, open } of items) {
    if (open) total++;
    if (!client) { hasNone = true; if (open) none++; continue; }
    const c = by.get(client.key) ?? { ...client, count: 0 };
    if (open) c.count++;
    by.set(client.key, c);
  }
  return { total, none: hasNone ? none : null, clients: [...by.values()].sort((a, b) => a.name.localeCompare(b.name, "pt") || a.key.localeCompare(b.key)) };
}

export const ofClient = <T extends { client: Client | null }>(items: T[], key: string | undefined) =>
  !key ? items : items.filter((i) => (i.client?.key ?? NO_CLIENT) === key);
