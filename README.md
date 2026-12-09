# MyCRM

CRM for selling websites to businesses. Next.js (App Router, TypeScript, Tailwind) + Supabase (Postgres, Auth) hosted on Vercel.

- Languages: pt-PT (default) and English, switched with the `lang` cookie (`src/i18n`).
- Tenant-ready: every business table carries `organization_id` and Row Level Security (`supabase/migrations`).
- Backlog: ClickUp space "MyCRM".

## Setup

```bash
npm install
cp .env.example .env.local   # fill in the Supabase URL and publishable key
npm run dev
```

Apply `supabase/migrations/*.sql` to the Supabase project in order.
