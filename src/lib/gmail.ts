// The base URLs can be overridden so tests run against a fake Google.
const TOKEN = `${process.env.GOOGLE_TOKEN_BASE ?? "https://oauth2.googleapis.com"}/token`;
const REVOKE = `${process.env.GOOGLE_TOKEN_BASE ?? "https://oauth2.googleapis.com"}/revoke`;
const API = `${process.env.GOOGLE_API_BASE ?? "https://gmail.googleapis.com"}/gmail/v1/users/me`;
export const SCOPES = "openid email https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly";

// Public origin of the request (behind Vercel's proxy the Host header is the public one).
export const originOf = (req: Request) => {
  const h = req.headers;
  return `${h.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "")}://${h.get("x-forwarded-host") ?? h.get("host")}`;
};
export const redirectUri = (origin: string) => `${origin}/api/google/callback`;

export function authorizeUrl(origin: string, state: string, challenge: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "", redirect_uri: redirectUri(origin), response_type: "code", scope: SCOPES,
    access_type: "offline", prompt: "consent", state, code_challenge: challenge, code_challenge_method: "S256",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function token(params: Record<string, string>) {
  const res = await fetch(TOKEN, { method: "POST", body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "", ...params }) });
  const j = await res.json();
  if (!res.ok) throw new Error(`token: ${j.error ?? res.status}`);
  return j as { access_token: string; refresh_token?: string };
}
export const exchangeCode = (origin: string, code: string, verifier: string) =>
  token({ grant_type: "authorization_code", code, redirect_uri: redirectUri(origin), code_verifier: verifier });
// Google keeps the same refresh token until it is revoked, so only a new access token comes back.
export const refreshAccess = async (refresh: string) => (await token({ grant_type: "refresh_token", refresh_token: refresh })).access_token;

export class NotFound extends Error {}
async function call(access: string, path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${access}`, ...(init.body ? { "Content-Type": "application/json" } : {}) } });
  if (res.status === 404) throw new NotFound();
  if (!res.ok) throw new Error(`gmail ${res.status}`);
  return res.json();
}

export const getProfile = (access: string) => call(access, "/profile") as Promise<{ emailAddress: string; historyId: string }>;

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64").replace(/.{76}/g, "$&\r\n");
// Hand-built MIME: UTF-8 subject (RFC 2047) and body, optional PDF attachment. CR/LF are stripped from headers to block header injection.
export function buildMime(m: { to: string; subject: string; body: string; pdf?: { name: string; bytes: Buffer } }) {
  const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
  const subject = /^[\x20-\x7e]*$/.test(clean(m.subject)) ? clean(m.subject) : `=?UTF-8?B?${Buffer.from(clean(m.subject)).toString("base64")}?=`;
  const head = [`To: ${clean(m.to)}`, `Subject: ${subject}`, "MIME-Version: 1.0"];
  const text = ["Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(m.body)];
  if (!m.pdf) return [...head, ...text].join("\r\n");
  const boundary = `mycrm-${Math.random().toString(36).slice(2)}`;
  const name = clean(m.pdf.name).replace(/"/g, "");
  return [
    ...head, `Content-Type: multipart/mixed; boundary="${boundary}"`, "", `--${boundary}`, ...text, `--${boundary}`,
    `Content-Type: application/pdf; name="${name}"`, `Content-Disposition: attachment; filename="${name}"`, "Content-Transfer-Encoding: base64", "", b64(m.pdf.bytes), `--${boundary}--`, "",
  ].join("\r\n");
}

// Returns the Gmail message id, used to avoid logging the same email twice when sync later sees it in Sent.
export async function sendMail(access: string, m: Parameters<typeof buildMime>[0]) {
  const sent = await call(access, "/messages/send", { method: "POST", body: JSON.stringify({ raw: Buffer.from(buildMime(m)).toString("base64url") }) });
  return sent.id as string;
}

export type GmailMessage = { id: string; threadId?: string; labelIds?: string[]; snippet?: string; internalDate?: string; payload?: { headers?: { name: string; value: string }[] } };

export async function listIds(access: string, q: string, pages: number) {
  const ids: string[] = [];
  let pageToken = "";
  for (let i = 0; i < pages; i++) {
    const r = await call(access, `/messages?maxResults=100&q=${encodeURIComponent(q)}${pageToken ? `&pageToken=${pageToken}` : ""}`);
    ids.push(...(r.messages ?? []).map((x: { id: string }) => x.id));
    if (!(pageToken = r.nextPageToken ?? "")) break;
  }
  return ids;
}

// New message ids since a history cursor. Returns the cursor to store next and whether more history is left (resume point = last record read).
export async function historySince(access: string, startHistoryId: string, maxPages: number) {
  const ids = new Set<string>();
  let pageToken = "", cursor = startHistoryId, more = false;
  for (let i = 0; i < maxPages; i++) {
    const r = await call(access, `/history?startHistoryId=${startHistoryId}&historyTypes=messageAdded&maxResults=100${pageToken ? `&pageToken=${pageToken}` : ""}`);
    for (const h of r.history ?? []) for (const a of h.messagesAdded ?? []) ids.add(a.message.id);
    pageToken = r.nextPageToken ?? "";
    if (!pageToken) { cursor = r.historyId ?? cursor; break; }
    const last = (r.history ?? []).at(-1);
    if (last) cursor = last.id;
    if (i === maxPages - 1) more = true;
  }
  return { ids: [...ids], cursor, more };
}

export async function fetchMetadata(access: string, ids: string[]) {
  const out: GmailMessage[] = [];
  for (let i = 0; i < ids.length; i += 10) {
    const batch = await Promise.all(ids.slice(i, i + 10).map((id) =>
      call(access, `/messages/${id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Subject`).catch(() => null))); // deleted meanwhile: skip
    out.push(...batch.filter((m): m is GmailMessage => !!m));
  }
  return out;
}

const addrs = (v: string) => [...v.matchAll(/[^\s<>,;"']+@[^\s<>,;"']+/g)].map((m) => m[0].toLowerCase());
const unescape = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// Keep only messages that involve a known contact, and store a short preview, not the whole mail (data minimisation).
export function mapMessages(msgs: GmailMessage[], contacts: Map<string, string>) {
  const rows: { contact_id: string; kind: "email"; direction: "in" | "out"; subject: string | null; body: string; occurred_at: string; external_id: string; link: string }[] = [];
  for (const m of msgs) {
    const labels = m.labelIds ?? [];
    if (labels.includes("DRAFT")) continue;
    const h = (n: string) => m.payload?.headers?.find((x) => x.name.toLowerCase() === n)?.value ?? "";
    const dir = labels.includes("SENT") ? "out" : "in";
    const people = dir === "in" ? addrs(h("from")) : [...addrs(h("to")), ...addrs(h("cc"))];
    const ids = new Set(people.map((a) => contacts.get(a)).filter((x): x is string => !!x));
    const subject = h("subject") || null;
    for (const contact_id of ids) {
      rows.push({
        contact_id, kind: "email", direction: dir, subject, body: unescape(m.snippet || subject || "").slice(0, 500),
        occurred_at: m.internalDate ? new Date(Number(m.internalDate)).toISOString() : new Date().toISOString(), external_id: m.id,
        link: `https://mail.google.com/mail/u/0/#all/${m.threadId ?? m.id}`,
      });
    }
  }
  return rows;
}

// Tells Google to drop the grant, so a disconnected mailbox no longer shows as connected in the Google account. Best effort: the local connection is deleted either way.
export const revokeToken = (refreshToken: string) => fetch(REVOKE, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refreshToken }) }).catch(() => {});
