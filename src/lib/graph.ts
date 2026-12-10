// The base URLs can be overridden so tests run against a fake Microsoft.
const AUTH = `${process.env.MS_LOGIN_BASE ?? "https://login.microsoftonline.com"}/common/oauth2/v2.0`;
const API = `${process.env.MS_GRAPH_BASE ?? "https://graph.microsoft.com"}/v1.0`;
export const SCOPES = "offline_access User.Read Mail.ReadWrite Mail.Send";
// ImmutableId keeps a message's id the same when it moves from Drafts to Sent Items, which is how sync dedupes.
const PREFER = 'IdType="ImmutableId", odata.maxpagesize=50';

// Public origin of the request (behind Vercel's proxy the Host header is the public one).
export const originOf = (req: Request) => {
  const h = req.headers;
  return `${h.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "")}://${h.get("x-forwarded-host") ?? h.get("host")}`;
};
export const redirectUri = (origin: string) => `${origin}/api/microsoft/callback`;

export function authorizeUrl(origin: string, state: string, challenge: string) {
  const p = new URLSearchParams({
    client_id: process.env.MICROSOFT_CLIENT_ID ?? "", response_type: "code", redirect_uri: redirectUri(origin), response_mode: "query",
    scope: SCOPES, state, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account",
  });
  return `${AUTH}/authorize?${p}`;
}

async function token(params: Record<string, string>) {
  const res = await fetch(`${AUTH}/token`, {
    method: "POST",
    body: new URLSearchParams({ client_id: process.env.MICROSOFT_CLIENT_ID ?? "", client_secret: process.env.MICROSOFT_CLIENT_SECRET ?? "", scope: SCOPES, ...params }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`token: ${j.error ?? res.status}`);
  return j as { access_token: string; refresh_token: string };
}
export const exchangeCode = (origin: string, code: string, verifier: string) =>
  token({ grant_type: "authorization_code", code, redirect_uri: redirectUri(origin), code_verifier: verifier });
export const refreshAccess = (refresh: string) => token({ grant_type: "refresh_token", refresh_token: refresh });

async function call(access: string, path: string, init: RequestInit = {}) {
  const res = await fetch(path.startsWith("http") ? path : `${API}${path}`, {
    ...init, headers: { Authorization: `Bearer ${access}`, Prefer: PREFER, ...(init.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (!res.ok) throw new Error(`graph ${res.status}`);
  return res.status === 202 || res.status === 204 ? null : res.json();
}

export const getProfile = async (access: string) => {
  const me = await call(access, "/me?$select=mail,userPrincipalName");
  return (me.mail ?? me.userPrincipalName) as string;
};

// Create a draft, then send it: sendMail returns no id, and we need the id to log the email without importing it twice later.
export async function sendMail(access: string, m: { to: string; subject: string; body: string; pdf?: { name: string; bytes: Buffer } }) {
  const draft = await call(access, "/me/messages", {
    method: "POST",
    body: JSON.stringify({
      subject: m.subject, body: { contentType: "Text", content: m.body }, toRecipients: [{ emailAddress: { address: m.to } }],
      attachments: m.pdf ? [{ "@odata.type": "#microsoft.graph.fileAttachment", name: m.pdf.name, contentType: "application/pdf", contentBytes: m.pdf.bytes.toString("base64") }] : [],
    }),
  });
  await call(access, `/me/messages/${draft.id}/send`, { method: "POST" });
  return draft.id as string;
}

export type GraphMessage = {
  id: string; subject?: string; bodyPreview?: string; webLink?: string; isDraft?: boolean; "@removed"?: unknown;
  from?: { emailAddress?: { address?: string } }; toRecipients?: { emailAddress?: { address?: string } }[]; ccRecipients?: { emailAddress?: { address?: string } }[];
  receivedDateTime?: string; sentDateTime?: string;
};
type Page = { value: GraphMessage[]; "@odata.nextLink"?: string; "@odata.deltaLink"?: string };

export const deltaPage = (access: string, link: string) => call(access, link) as Promise<Page>;
export const initialDeltaUrl = (folder: "inbox" | "sentitems", sinceIso: string) =>
  `${API}/me/mailFolders/${folder}/messages/delta?$select=id,subject,bodyPreview,from,toRecipients,ccRecipients,receivedDateTime,sentDateTime,webLink,isDraft&$filter=receivedDateTime ge ${sinceIso}`;

// Keep only messages that involve a known contact, and store a short preview, not the whole mail (data minimisation).
export function mapMessages(msgs: GraphMessage[], dir: "in" | "out", contacts: Map<string, string>) {
  const rows: { contact_id: string; kind: "email"; direction: "in" | "out"; subject: string | null; body: string; occurred_at: string; external_id: string; link: string | null }[] = [];
  for (const m of msgs) {
    if (m["@removed"] || m.isDraft) continue;
    const addrs = dir === "in" ? [m.from] : [...(m.toRecipients ?? []), ...(m.ccRecipients ?? [])];
    const ids = new Set(addrs.map((a) => contacts.get((a?.emailAddress?.address ?? "").toLowerCase())).filter((x): x is string => !!x));
    for (const contact_id of ids) {
      rows.push({
        contact_id, kind: "email", direction: dir, subject: m.subject ?? null, body: (m.bodyPreview || m.subject || "").slice(0, 500),
        occurred_at: m.sentDateTime ?? m.receivedDateTime ?? new Date().toISOString(), external_id: m.id, link: m.webLink ?? null,
      });
    }
  }
  return rows;
}
