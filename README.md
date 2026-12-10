# MyCRM

CRM for selling websites to businesses. Next.js (App Router, TypeScript, Tailwind) + Supabase (Postgres, Auth) hosted on Vercel.

- Languages: pt-PT (default) and English, switched with the `lang` cookie (`src/i18n`).
- Tenant-ready: every business table carries `organization_id` and Row Level Security (`supabase/migrations`).
- Features: contacts and companies (CSV import/export, GDPR export and delete), sales pipeline (kanban, one-off plus monthly value), tasks and calendar, quotes with `YYYY/NNN` numbering and PDF export, company details in `/settings`.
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

Migrations so far: `0001` foundation, `0002` contacts and companies, `0003` deals, `0004` tasks, `0005` quotes.

## Checks

```bash
npm test          # unit tests (the PDF test also uses pdftotext when installed)
npm run lint
npx tsc --noEmit
npm run build
```

`next.config.ts` lists `pdfkit` in `serverExternalPackages` because it reads font files from disk at runtime.
