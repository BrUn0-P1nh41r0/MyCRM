# MyCRM

CRM for selling websites to businesses. Next.js (App Router, TypeScript, Tailwind) + Supabase (Postgres, Auth) hosted on Vercel.

- Languages: pt-PT (default) and English, switched with the `lang` cookie (`src/i18n`).
- Tenant-ready: every business table carries `organization_id` and Row Level Security (`supabase/migrations`).
- Features: contacts and companies (CSV import/export, GDPR export and delete), sales pipeline (kanban, one-off plus monthly value), tasks and calendar, quotes with `YYYY/NNN` numbering and PDF export, company details in `/settings`, mailbox integration (Gmail): send quotes and templated emails from your own mailbox, log them on the contact timeline, and sync mail to/from your contacts on demand, staff accounts (the owner creates them in `/settings`), automations (`/automations`: create a follow-up task when a deal enters a stage, or when it sits in a stage for N days), reports page (`/reports`: MRR/ARR, open and weighted pipeline, win rate over 90 days, average deal, sales cycle, quote acceptance, deals by stage, won value per month, loss reasons), WhatsApp click-to-chat (opens WhatsApp with the contact's number and a template message, logs that a chat was started).
- A quote that is sent, accepted or rejected is locked (lines, dates, notes, delete) by database triggers, because the customer holds its PDF. Use "Back to draft" to edit it again. Status changes and erasing a contact still work.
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

Migrations so far: `0001` foundation, `0002` contacts and companies, `0003` deals, `0004` tasks, `0005` quotes, `0006` email (mailbox connection, templates, email fields on interactions), `0007` Gmail provider, `0008` template channel, `0009` automations, `0010` staff, `0011` lock sent quotes, `0012` owner-only deletes.

## Checks

```bash
npm test          # unit tests (the PDF test also uses pdftotext when installed)
npm run lint
npx tsc --noEmit
npm run build
```

`next.config.ts` lists `pdfkit` in `serverExternalPackages` because it reads font files from disk at runtime.

## Mailbox setup

In Google Cloud Console (free, no billing needed): create a project, enable the **Gmail API**, configure the OAuth consent screen (choose **Internal** if the account is Google Workspace, otherwise **External** and then publish it to **In production** so the login does not expire every 7 days; you will see an "unverified app" warning once, which is expected for a private single-user app), add scopes `gmail.send` and `gmail.readonly`, and create an OAuth client of type **Web application** with redirect URI `<site>/api/google/callback`. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `TOKEN_ENCRYPTION_KEY` (see `.env.example`) in Vercel, then connect from `/settings`.

The refresh token is encrypted with AES-256-GCM (key only in the env var) and the row is readable only by its owner. Sync is on demand (button in `/settings`) using Gmail's history cursor; there is no background job and no service-role key. The first sync looks at the last 30 days of mail to or from your contacts (150 emails at most). `GOOGLE_TOKEN_BASE` / `GOOGLE_API_BASE` override the Google URLs for tests.

## WhatsApp

Click-to-chat only: the contact page opens `wa.me/<number>?text=...` (works with personal WhatsApp), using a WhatsApp message template picked on the contact page. Message templates are managed in `/settings` and belong to a channel (email or WhatsApp; WhatsApp ones have no subject). A bare 9-digit phone number is assumed Portuguese (+351). Nothing is sent or read automatically. The official Cloud API (send/receive inside the CRM) was researched and postponed: it needs a Meta Business account, per-message charges for business-started chats and a number set up for the API.

## Reports

`/reports` is computed live from deals, quotes and tasks (no caching). MRR is the sum of the monthly value of won, in-production and delivered deals; cancellations are not tracked yet, so MRR only goes down if you edit or reopen the deal. The won date is set when a deal first becomes won and kept through in production and delivered. Deals won before this change with no won date are left out of the time-based figures (win rate, cycle, per month).

## Automations

Rules are managed in `/automations`; the only action is creating a task, which shows on the home page and in the tasks list. "Enters a stage" runs when a deal changes stage (task due in N days). "Stays in a stage" is checked whenever the home or tasks page opens, not in the background (Vercel Hobby cron is daily and needs a service key), so tasks appear the next time you open the app. Each rule creates at most one task per deal per stay in a stage. A new deal counts as entering its first stage (deals added by CSV or SQL do not). Rules apply to your whole organization.

## Quotes move the deal

A quote belongs to a company (required; the contact is optional) and a deal has at most one quote (unique index `quotes_one_per_deal`, migration `0015`), so the deal's stage can follow its quote without ambiguity. A deal without a company cannot get a quote until it has one. Deleting a company still clears the link on its quotes (so erasure works), which the app then asks you to fix when you edit the quote.

When a quote linked to a deal changes status, the deal follows: sent (by email or "mark as sent") moves Lead, Contacted, Discovery call or Negotiation to Proposal sent; accepted moves open or lost deals to Won; rejected moves open deals to Lost (reason "Orçamento rejeitado"); back to draft moves Proposal sent, Won or Lost to Negotiation. Deals already in production or delivered are never pulled back, and a rejection never closes a won deal. The move goes through the same code as dragging a card, so automations for the new stage run too. Rules: `stageAfterQuote` in `src/lib/pipeline.ts`.

## Staff accounts

Slow page? Set `TIMING_LOGS=1` in Vercel and redeploy: every database call is then logged as `[timing] METHOD /path 23ms` (path only, never the query or the data) in the runtime logs, one line per call, grouped per request by Vercel. Remove it when done.

The owner creates staff in `/settings` → Team (email plus a temporary password). Staff join the owner's organization as `member`: they see all CRM data, but cannot manage the team or edit company details, and everyone can change their own password there. Each user connects their own Gmail. Creating users needs the Supabase secret (service-role) key in the server environment as `SUPABASE_SERVICE_ROLE_KEY` (Vercel → Settings → Environment Variables, never in the code); without it the Team section only shows a hint. Removing a staff member deletes their account (their tasks, contacts and deals stay). Turning off public signups in Supabase does not affect this, because accounts are created by the server, not by the public signup form.

## Roles and backups

Only the owner can delete contacts, companies, deals, tasks, quotes, notes, tags, templates and automations; staff can read, create and edit (and remove quote lines and tag links). The rule lives in the database (`can_delete()` in `0012`), so it also holds for direct API calls; `src/lib/role.ts` only hides the buttons. To let another role delete later, change both. Per-user permission checklists are not built.

The free Supabase plan keeps no backups. The owner downloads one from `/settings` → Backup (a JSON file of all business tables, without logins or the mailbox token); a weekly reminder is scheduled. To restore, the owner uploads that file in `/settings` → Backup. It only works in an empty account (no contacts, companies, deals, tasks or quotes), never overwrites anything, keeps quote numbers and rebuilds the number counter; logins and the mailbox connection are not part of a backup, so staff accounts are recreated and Gmail is reconnected by hand. Migration `0013` holds the database function; files over about 4 MB cannot be uploaded (Vercel limit).

## Database security tests

`npm run test:db` (needs `SUPABASE_ACCESS_TOKEN`, a Supabase personal access token) runs `supabase/tests/run.py` against the live project: another organization sees and changes nothing, a mailbox belongs to one user, staff cannot delete, sent quotes are frozen, quote numbering, deal and task rules, signup creates an owner, backup restore (owner only, empty account only, numbers kept). It creates three throwaway users, runs every scenario in a transaction that is rolled back, and removes the users, so no business data is touched. Run it after any change to a migration or a policy. Not covered by an automated test: the owner check inside the Team actions (`settings/staff-actions.ts`); it was checked by hand by replaying the owner's create-account request from a staff session.

## Install on iPhone / iPad

Open the app in Safari, tap Share, then "Add to Home Screen". It opens full screen with its own icon (`src/app/icon.png`, `apple-icon.png`, `public/icon-*.png`) and dark status bar. Sign in once inside the home-screen app: it keeps its own session, separate from Safari. Below 1024px wide (iPad portrait, phones) the nav is a hamburger drawer; from 1024px it is the full bar. There is no offline mode: it needs a connection like the website.

## Clients on Pipeline and Tasks

Pipeline and Tasks have a client list on the left (on top on smaller screens). "All clients" shows everything; choosing a client shows only its deals or tasks, and on Pipeline the totals follow. A client is the deal's company, or the contact when the deal has no company; a task takes its client from its deal, else from its contact. Tasks is a board with the same four columns as Projects (To do, In progress, In review, Done); a task opens in the same pop-up, with type, date and time, deal, contact, subtasks and comments. The Done column shows the 30 most recently finished. Each task shows which deal it comes from. Project tasks also have a start date, tags, and a history of changes shown with their comments. **My tasks** (linked from Tasks and from the overdue tile on Home) lists the open project tasks assigned to you and the overdue follow-ups. Company and deal pages list their projects.

## Projects (task boards)

**Projects** is a ClickUp-style board for developing the websites you sell. A project has a name, optional description and optional company and deal, or it can be marked **Internal** (your own company, for example building the CRM itself): an internal project has no client company. Its tasks sit in four columns (To do, In progress, In review, Done): add a task, click it to open it, and move it with the dropdown on the card or by dragging it to another column or onto another card (it lands just before that card); the ↑ ↓ buttons on a card move it within its column, which is what to use on touch screens (dragging does not work there). Tasks can be assigned to anyone on the team. Staff can create and edit; only the owner deletes. These are separate from **Tasks**, which stay the sales follow-ups (calls, meetings, emails). Backups and restores include projects and their tasks (assignees are cleared on restore). Click a task to open it in a pop-up window (Esc or a click outside closes it; full screen on phones): the title, status, assignee, due date, priority and description are edited in place and save on their own (no Save button; a failed save shows **Retry**). It also has a **subtask checklist** (the card shows ✓ done/total) and **comments** (author and time; the author or the owner can remove a comment, comments cannot be edited). The project, Pipeline and Tasks pages refresh themselves every 5 seconds (changes by another tab or through the API appear without a reload), but never while the tab is hidden, your cursor is in a field, a task window or an "add" panel is open, or you are dragging a card (`auto-refresh.tsx`). Tables: `projects`, `project_tasks` (migration 0017), `project_subtasks`, `project_comments` (0018).

## API for an assistant or script (`/api/v1`)

A token expires one year after it is created (Settings → API access shows the date); create a new one then.

The owner creates a token in **Settings → API access**, for one of the staff accounts (create a staff account for it first, for example "Claude"). The token is shown once; only its hash is stored. It acts as that staff user: it can create and edit, **never delete** (there are no delete endpoints), and it only ever sees your organization. Revoke it in the same place. Requests send `Authorization: Bearer <token>` and JSON; errors are `401` (bad token), `404` (not yours or not found), `400` (invalid fields).

| Call | What it does |
| --- | --- |
| `GET /api/v1/members` | Team members (ids for `assignee_id`) |
| `GET /api/v1/projects` | Projects with task counts |
| `POST /api/v1/projects` | `{name, description?, company_id?, deal_id?, internal?}` (`internal: true` cannot be combined with a company) |
| `GET /api/v1/projects/:id` | Project with its tasks, subtasks and comments |
| `PATCH /api/v1/projects/:id` | Any of the project fields; `internal: true` also clears the company |
| `POST /api/v1/projects/:id/tasks` | `{title, description?, status?, priority?, start_date?, due_date? (YYYY-MM-DD), assignee_id?, tags? (array of strings)}` |
| `PATCH /api/v1/tasks/:id` | Any of those fields (status: `todo`, `in_progress`, `in_review`, `done`; priority: `low`, `medium`, `high`, `urgent`) |
| `POST /api/v1/tasks/:id/subtasks` | `{title}` |
| `PATCH /api/v1/subtasks/:id` | `{done?, title?}` |
| `POST /api/v1/tasks/:id/comments` | `{body}` (author is the staff user the token belongs to) |

Needs `SUPABASE_SERVICE_ROLE_KEY` on the server (already used by Team). Table: `api_tokens` (migration 0019), unreachable for logged-in users; the API runs with the service key and scopes every query to the token's organization in `src/lib/api.ts`. There is no rate limit.
