# MyCRM

CRM for selling websites to businesses. Next.js (App Router, TypeScript, Tailwind) + Supabase (Postgres, Auth) hosted on Vercel.

- Languages: pt-PT (default) and English, switched with the `lang` cookie (`src/i18n`).
- Tenant-ready: every business table carries `organization_id` and Row Level Security (`supabase/migrations`).
- Features: contacts and companies (CSV import/export, GDPR export and delete), sales pipeline (kanban, one-off plus monthly value), tasks and calendar, quotes with `YYYY/NNN` numbering and PDF export, company details in `/settings`, mailbox integration (Microsoft 365/Outlook): send quotes and templated emails from your own mailbox, log them on the contact timeline, and sync mail to/from your contacts on demand.
- Quotes are not invoices: invoicing needs AT-certified software and is out of scope.
- Code map: `graphify-out/GRAPH_REPORT.md` is generated, not committed. A SessionStart hook (`.claude/settings.json`) rebuilds it with `graphify update .` (AST only; SQL files are not in the graph).
- Backlog: ClickUp space "MyCRM".

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the Supabase URL and publishable key
npm run dev
```

Apply `supabase/migrations/*.sql` to the Supabase project in order.

Migrations so far: `0001` foundation, `0002` contacts and companies, `0003` deals, `0004` tasks, `0005` quotes, `0006` email (mailbox connection, templates, email fields on interactions).

## Checks

```bash
npm test          # unit tests (the PDF test also uses pdftotext when installed)
npm run lint
npx tsc --noEmit
npm run build
```

`next.config.ts` lists `pdfkit` in `serverExternalPackages` because it reads font files from disk at runtime.

## Mailbox setup

Register an app in Microsoft Entra (accounts: organizational directory and personal), add the redirect URI `<site>/api/microsoft/callback`, add delegated Graph permissions `offline_access User.Read Mail.ReadWrite Mail.Send`, then set `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` and `TOKEN_ENCRYPTION_KEY` (see `.env.example`) in Vercel. The client secret expires (24 months at most): renew it before then. Connect from `/settings`.

The refresh token is encrypted with AES-256-GCM (key only in the env var) and the row is readable only by its owner. Sync is on demand (button in `/settings`) via Graph delta queries; there is no background job and no service-role key. `MS_LOGIN_BASE` / `MS_GRAPH_BASE` override the Microsoft URLs for tests.
