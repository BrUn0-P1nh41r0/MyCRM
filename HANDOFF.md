# MyCRM handoff

Everything built and decided so far, so a new Claude session (for example the VS Code extension) can continue without the old chat.
Read this file first, then `README.md` (user-facing features and setup) and `AGENTS.md` (Next.js warning).
No secrets are in this file or in the repo. Never put any there.

## 1. What this is

MyCRM is a CRM the owner (based in Portugal; the app is pt-PT first) built for his own company, which sells websites. It is tenant-ready (every table has `organization_id` plus row-level security) but there is no billing. It is meant to be reusable for future projects.

- Live site: private production deployment on Vercel (every push/merge to `main` deploys)
- Repo: https://github.com/BrUn0-P1nh41r0/MyCRM
- Stack: Next.js 16.5.1 (App Router, TypeScript, Tailwind 4), Supabase (Postgres, Auth, RLS), Vercel.
- Locale: pt-PT default plus English (`src/i18n/index.ts`). EUR, NIF, IVA, GDPR. Invoicing is out of scope; quotes are in.
- Public signups are OFF. Staff accounts are created server-side by the owner in Settings → Team.
- The owner is the only `owner`; other users are `member` (staff). Deleting anything is owner-only (`can_delete()`).

### Next.js is not the one you know
`AGENTS.md` says it: this Next version has breaking changes. Read `node_modules/next/dist/docs/` before using an API. Things already learned: `params` and `searchParams` are Promises; middleware is `src/proxy.ts`; route files export only handlers; `"use server"` files may only export async functions (shared constants go in `src/lib`); `serverExternalPackages: ["pdfkit"]`; `experimental.serverActions.bodySizeLimit: "4mb"`.

## 2. What is built (all merged to `main`)

1. Foundation, auth, roles, org/profile.
2. Contacts and Companies (CSV import/export, tags, GDPR export/delete, interactions/history, NIF validation, generic consumer NIF `999999990` may repeat).
3. Sales pipeline (9 stages: lead, contacted, discovery_call, proposal_sent, negotiation, won, in_production, delivered, lost). Board with per-stage totals, drag and "move to" select, per-user hidden stages saved on the profile (`profiles.pipeline_hidden`).
4. Tasks (sales follow-ups: call/meeting/email) and Calendar.
5. Quotes (numbering `YYYY/NNN`, PDF, frozen once sent by a DB trigger, email with PDF, recipient picker). One quote per deal; a quote requires a company.
6. Email via Gmail (OAuth, encrypted refresh token, on-demand sync, revoke on disconnect). Gmail is in Testing mode (refresh token expires every 7 days; reconnect weekly).
7. WhatsApp click-to-chat (no API yet; Cloud API later).
8. Reports and Home dashboard.
9. Automations (stage-based follow-up tasks).
10. Staff accounts, backup download and restore (`restore_backup()` RPC, owner only, empty org only).
11. Quote to deal automation: sending/accepting/rejecting/reverting a quote moves the deal (`src/lib/deal-stage.ts`).
12. Linked pickers: choosing a company filters contacts/deals everywhere (deals, quotes, tasks).
13. Dark restyle, phone layout, hamburger side drawer below 1024px, installable on iPhone/iPad home screen (manifest, icons, safe areas, 16px inputs, extra nav top space only on touch screens ≥700px to avoid the iPadOS top-edge blur).
14. **Projects** (ClickUp-style, separate from `tasks`): projects with optional company/deal or **Internal**; board columns todo / in_progress / in_review / done; task window (native `<dialog>`) with fields, subtasks, comments; priorities, due date, assignee; manual order inside a column (`position`, drag onto a card or ↑ ↓ buttons; computed server-side in `moveProjectTask`).
15. **API** `/api/v1` with personal tokens (Settings → API access, owner only, token bound to a staff user, shown once, only its SHA-256 stored). Endpoints: members; projects (list, create, read with tasks); tasks (create, patch); subtasks (create, patch); comments (create). **No delete endpoints.** All queries run with the service key and are scoped by hand to the token's organization (`src/lib/api.ts`). No rate limit, no expiry.
16. Auto refresh every 5 s on Projects, Pipeline and Tasks pages (`src/app/(app)/auto-refresh.tsx`), skipped while the tab is hidden, the cursor is in a field, a dialog/details panel is open, or a drag is in progress.

17. Vercel functions pinned to `dub1` (`vercel.json`) to sit next to the Supabase database (West EU, Ireland); the Vercel default `iad1` made every click cross the Atlantic several times.
18. Double-click guard: `Submit` (`src/app/(app)/submit.tsx`) disables a form's button while its server action runs; use it instead of `<button>` in every `<form action>`.
19. Fewer database round trips: `canDelete` reads the session with `getClaims()` (local) instead of `getUser()` (network); Home and Tasks fetch it in parallel with their data. Latency not measured (no way to time logged-in pages from Claude); ask Bruno which clicks are still slow.
20. Timing logs: with `TIMING_LOGS=1` in Vercel every Supabase call logs `[timing] METHOD /path 23ms`, path only (`src/lib/timing.ts`, wired into `supabase/server.ts` and `admin.ts`). Off by default.
21. Fewer sequential queries off the hot path: CSV import runs updates 25 at a time (an existing email listed twice in a file now counts as one update, last row wins); backup reads its tables in parallel. The team email lookup (one `getUserById` per member) was left as is on purpose: `listUsers` returns every user in the Supabase project and pages at 1000.
22. Projects look like ClickUp: `projects/layout.tsx` puts the project list (with open-task counts) in a left sidebar, the project page shows the task board first with an "Add task" pop-up, and the "+" in the sidebar opens a "New project" pop-up. Both pop-ups use `Modal` (`src/app/(app)/modal.tsx`, native `<dialog>`, centred, closes on submit). `/projects` has no overview any more: it redirects to the last project opened (cookie `last_project`, set by `projects/remember-project.tsx`) or to the first one by name; it only shows "no projects yet" when there are none. Each sidebar row has a "..." menu (shown on hover) with Edit and, for the owner only, Delete project (after a confirm); it opens one shared edit pop-up (`projects/sidebar-list.tsx`). The old edit panel under the board is gone; The old Delete button under the board is gone. Saving an edit lands on the edited project. Not yet looked at in a browser.
23. Projects use the full screen width (`page-width.tsx` lifts the 64rem limit for `/projects*` only); long unbroken words in a card title (for example `TOKEN_ENCRYPTION_KEY`) wrap inside the card instead of pushing the column wider.
24. Board to-do fixes: a duplicate NIF says so (Postgres `23505`); deals and quotes refuse a contact from another company when the pair is created or changed (`src/lib/company-contact.ts`, old mismatched records stay editable); `PATCH /api/v1/projects/:id`; the Team and API-token owner checks are covered by `src/lib/team.test.ts`, which runs the real server actions with stubbed imports (needs Node 22.15+ for `registerHooks`); API tokens expire 365 days after `created_at` (`tokenExpiry` in `api-token.ts`, date shown in Settings).
25. Dates are European (dd/mm/yyyy, 24h Lisbon time) in both languages, in the UI and on quote PDFs: use `fmtDate` / `fmtDateTime` from `src/lib/dates.ts`, never `toLocaleString()`. Singular "1 Contact" and "1 day".
26. Task pop-up like ClickUp (cards 1-3 of section 6): two columns with comments on the right (stacked on a phone), title and description edited in place, property rows for status, assignee, due date, priority. `projects/task-view.tsx`; each field saves alone through `updateTaskField` (`taskPatch` in `src/lib/projects.ts` is the allow-list), so never go back to posting the whole task from a form. Status goes through `moveProjectTask`. Edits the page props do not show yet are kept per task (`unsettled` in `task-view.tsx`, logic and tests in `src/lib/projects.ts`), so reopening a task before its save returns shows the typed values; any new editable field must go through the saver's `set`.
27. Ruflo set up with `ruflo init` (dev tooling only, not part of the app): `.claude/` gets agents, commands, skills and helpers, `.claude-flow/` its config, and `.claude/settings.json` enables the ruflo plugins. Nothing of ruflo's is pre-approved, and its tools that run commands are denied there. The existing SessionStart `graphify` hook was kept. `.swarm/` and other runtime files are gitignored.
28. Client list on Pipeline and Tasks (`?client=company:<id>` / `contact:<id>` / `none`, logic in `src/lib/clients.ts`, `client-sidebar.tsx`), deal name on each task, `/my-tasks` (linked from Tasks and the Home overdue tile; not in the nav bar, which is full at 1024px in Portuguese), linked projects on company and deal pages, filters on the project board, previous/next arrows in the task pop-up (card 7), subtasks restyle (card 8). The auto-refresh asks the server before refreshing, so an offline page stays on screen. ESLint ignores ruflo's `.claude/` scripts.
29. Tasks is a board on `tasks.status` (0022; a trigger keeps `status` and `done_at` in step, so write either one; 0024 makes `status` and `priority` required; a deal or task with only a person is listed under that person's company when there is one, the same in Pipeline and Tasks). It reuses `projects/task-view.tsx` with `sales` set and its own actions (`tasks/actions.ts`, `salesPatch`). Project tasks have `start_date`, `tags text[]` (edited as comma-separated text) and `project_task_activity`, written only by a trigger (0023). 0023 also makes `restore_backup` fill in defaults for columns added after a backup was taken: add new NOT NULL columns to its `defaults`.
30. Visual pass (2026-12-18, PR "Visual pass: name menu, pop-up forms, scrolling boards"): the top bar ends with the person's name (`user-menu.tsx`: Settings and Log out); the language picker is a footer on every page, bottom right; Home has no welcome line. Pipeline stages are one row that scrolls sideways; on Pipeline, Projects and Tasks a column is never taller than the screen and scrolls inside. Forms for new deal, company, contact (and CSV import), quote and automation are buttons that open a pop-up (`modal.tsx`; `keepOpen` for forms that can return an error); Companies, Contacts and Quotes are tables, and Quotes show a coloured status badge (`QUOTE_BADGE` in `src/lib/quote.ts`). No database change.

Migrations (all applied to the live database): 0001 foundation, 0002 contacts/companies, 0003 deals, 0004 tasks, 0005 quotes, 0006 email, 0007 gmail, 0008 template channel, 0009 automations, 0010 staff, 0011 lock sent quotes, 0012 owner-only deletes, 0013 restore_backup, 0014 pipeline_hidden, 0015 one quote per deal, 0016 generic NIF, 0017 projects, 0018 subtasks and comments, 0019 api_tokens (+ service-role grants), 0020 internal projects, 0021 task position, 0022 task board (status, priority, subtasks, comments), 0023 project task start date, tags and history, 0024 task status and priority required. 0025 API author in the history and owner-only subtask delete.

## 3. Run it locally

```bash
git clone https://github.com/BrUn0-P1nh41r0/MyCRM.git && cd MyCRM
npm install
cp .env.example .env.local   # fill in the values below yourself; never commit
npm run dev                   # http://localhost:3000
```

`.env.local` needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Optional: `SUPABASE_SERVICE_ROLE_KEY` (Team and API tokens), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `TOKEN_ENCRYPTION_KEY` (Gmail). **Local points at the real database**: anything created or deleted locally is real data. Prefer a second Supabase project for experiments.

Checks before every PR: `npx tsc --noEmit`, `npm run lint`, `npm test` (31 unit tests, `node --test src/lib/*.test.ts`), `npm run test:db` (13 DB scenarios; needs `SUPABASE_ACCESS_TOKEN` and the project ref, runs as throwaway users in rolled-back transactions), `npm run build`.

## 4. How to work with Bruno (standing instructions)

- Use **ponytail "lazy senior dev" mode**: the smallest complete change. End replies with what was skipped or not checked, and any risk.
- Open the PR for each piece of work without asking. Refer to PRs by their name, not their number. Bruno merges them himself; check a PR is actually merged before assuming it.
- After every completed main task run `graphify update .` (knowledge graph in `graphify-out/`).
- Update the README in the same commit as the work.
- Commit messages end with the two trailer lines the session gives (Co-Authored-By and Claude-Session). PR bodies end with the "Generated with Claude Code" line. Never put model identifiers in commits or PRs. Never commit secrets.
- **Secrets:** never ask Bruno to paste tokens/passwords in chat. For API hosts use the `request_credential` tool (or Bruno adds a Network secret in the environment settings himself). For env vars he adds them in Vercel.
- Branch per piece of work from `origin/main`: `git checkout -q --no-track -B claude/<topic>-$(date +%s) origin/main`, push with `git push -q -u origin HEAD`, open the PR with `gh api repos/BrUn0-P1nh41r0/MyCRM/pulls -X POST ...` (in the cloud sandbox `gh pr` is blocked; on Bruno's Mac `gh` is installed and logged in, so use `gh pr create` as `CLAUDE.md` says).
- Verify UI changes in a real browser (Playwright, desktop 1280 and phone 390; iPad 820x1180 and 1180x820 for tablet), send screenshots, and say plainly what was not tested (never claim an iPad/real-device check you did not do).

### Test data rules (important)
- Browser checks use **only own throwaway users** (`@test.invalid`) and delete them afterwards. Scope every SQL statement to the throwaway user's own organization. Never run unfiltered writes against the live database.
- The freeze trigger blocks deleting an org with non-draft quotes. Cleanup: `update quotes set status='draft' where organization_id in (<throwaway orgs>)`, then `delete from organizations where id in (...)`, then `delete from auth.users where email like '%@test.invalid'`.
- DB test users: `99999999-9999-9999-9999-99999999990{1,2,3}` (A owner, B other org, M staff of A).
- Real data must stay intact. Counts grow because Bruno uses the app himself.
- PostgREST caps at 1000 rows: page with `allRows` (`src/lib/paged.ts`).
- SQL on the live DB is applied through the Supabase Management API (a helper script in the old session scratchpad, not in the repo); migrations are applied there and also committed in `supabase/migrations`.

## 5. Using the API as an assistant

A staff user for the assistant exists in the owner's organization, with an API token (created in Settings → API access). In a cloud session the token can be stored as a network secret so the proxy adds the header. Locally, send `Authorization: Bearer <token>` yourself; get the token from the owner through a secure channel, never chat, and never commit it.

The internal project **MyCRM** on the live board holds the backlog (see section 6). Bruno wanted Claude to be able to create, move and comment tasks there. Do not delete anything; the API cannot, and only the owner can in the app.

## 6. Open items and ideas

**Merged and tested live (section 10): the PR "API author, lighter refresh, owner-only subtasks"; migrations 0022-0025 are all applied on live.** Notes from it: API changes carry their author through `project_tasks.api_editor` (the API route writes it on every task update); the project page and Tasks load only the newest 100 comments and 50 history lines per task; team names come from `src/lib/team.ts` (cached 60 s per server instance); subtask deletes are owner-only. Still to do: run `npm run test:db` (needs the Supabase access token; never run for 0022-0025, the tester checked the same things by hand on live), and check the 50-line history cap and the Portuguese text on the new screens.

**Visual pass (Bruno, 2026-12-18, 7 cards, tag `visual`): all seven are built in the PR "Visual pass: name menu, pop-up forms, scrolling boards" (item 30 in section 2), merged, tested live by the tester (section 10, 60 checks passed) and moved to Done on the board.** Still plain in-page forms on purpose: Settings, the add forms on a contact, company, deal and quote page, quote lines. **Four open cards from the tester's review (tag `visual`, To do), take them in one small PR:** (1) the name in the menu is the part of the email before the @, better a Name field in Settings (medium); (2) on tablet-size screens the Pipeline column ends below the screen (95 px at 820x900), measure from the column's top instead of a fixed `22rem` (medium); (3) the Automations button should say "+ New automation" (low); (4) pop-ups that close on submit lose the typed text when the server refuses, use `keepOpen` where an error can come back (low). When a card is built, the tester moves it to In review, tests it, then moves it to Done.

**Small visual fixes (2026-12-18), in the PR "Visual fixes: tablet Pipeline height, New automation button", merged and tested live by the tester (section 10); both cards are Done:** Pipeline columns are as tall as the screen minus where the board starts (set on resize in `pipeline/board.tsx`, `100dvh - 28rem` until it has run; tester item 2 and its follow-up) and the Automations button and its pop-up title say "New automation" / "Nova automação" (item 3). The four cards the tester left (menu name, refused pop-ups, language going to Home, 44 px page scroll from the footer) are built in the next paragraph.

**Four last visual cards (2026-12-18), in the PR "Name in Settings, language stays, refused pop-ups reopen", merged and tested live by the tester (section 10); no database change was in the PR (`profiles.full_name` has existed since 0001), **but one is needed, see the first line of the next paragraph:** (1) Settings has a "Your name" box for every user (its own Saved message, `namesaved`/`nameerror` in the address); the menu, and the team names in `src/lib/team.ts`, show it, else the email handle; saving calls `revalidatePath("/", "layout")` or the menu would keep the old name. (2) `setLocale` goes back to the page you were on (the `referer`, same host only, a single leading slash only). (3) Pop-ups that close on submit now reopen with what was typed and the error message when the server redirects to `?error=`: see `Dialog` in `modal.tsx`; each `<Modal>` passes `errors={{ "*": message, code: message }}`; it takes `error` out of the address on submit so a second refusal at the same address still reopens; the typed text is kept in a module variable because the page can remount while it reloads. (4) The Pipeline columns also subtract the footer, Projects uses `100dvh - 17rem`: no page scroll at 1280x900, 1440x800 and Pipeline 820x900. Still scrolls (not the footer, about 115 and 187 px with the footer hidden): Tasks and Projects at 820 px wide, where the filters and the project list stack above the board. **Open after the live test, high, one SQL line:** on live the service role cannot read `public.profiles` (no SELECT grant), so the team names in the assignee list, the history and comments still show emails (the menu name works, it uses the user's own session). Fix: a migration `grant select (id, full_name) on public.profiles to service_role;`, apply it on live, then re-check with a named user (card "Team names fall back to emails on live: service_role cannot read profiles"). Add a check to `supabase/tests/run.py`. The card "Name in the top-bar menu" stays In review until then; the other three cards and the two hardening cards are Done.

MyCRM project board (2026-12-17): the PR "API author, lighter refresh, owner-only subtasks" is merged, migration 0025 is applied on live and tested there (section 10); its four cards (API author in history, API tags case, cap on the refresh load, staff subtask delete) are moved to Done with a comment each. All 26 cards are Done, nothing is open. Staff subtask delete is decided: owner-only. nothing open from the old to-do list. Bruno rotated `TOKEN_ENCRYPTION_KEY` himself (reported 2026-12-16). Decided by Bruno on 2026-12-16, do not reopen unless asked: gaps in quote numbering after deleting a draft stay, and the API gets no rate limit.

Ruflo (2026-12-16): the MCP server `claude-flow` is registered on Bruno's Mac only (local scope), running `@claude-flow/cli@3.88.0` installed in `~/.ruflo-mcp` with `--ignore-scripts`. Its `CLAUDE_FLOW_MCP_TOOLS` filter only hides tools, it does not block them: the deny list in `.claude/settings.json` is the protection, so do not re-add `mcp__claude-flow__*` or `npx claude-flow*` to `allow`, and re-check the deny list when upgrading. The four ruflo plugins are not installed; they run in-process with full access and have not been code-reviewed.

Speed (fixed): measured on 2026-12-14 (see section 10). The database is not the main cost: calls take 17-122 ms (mostly 20-50), a page makes 3-8 of them (100-330 ms) against 350-750 ms of wall time, measured from the cloud sandbox. Slowest flow: create a quote, about 744 ms click to quote page. Cheap trims, each only 20-35 ms: Home and Tasks query `deals` twice; Tasks loads every contact and deal on each render; the 5 s auto-refresh costs 4-6 calls per refresh. The rest of the wait is network, rendering and the login proxy, which have not been measured. **Resolved:** after the Dublin region, the round-trip trims and the pending buttons, Bruno reported on 2026-12-14 that everything feels normal again, including creating a quote. The investigation is closed; the trims above are optional and not worth doing unless it gets slow again. `TIMING_LOGS` is set to `0` in Vercel (off); set it to `1` and redeploy to measure again.

**Bruno's next request (2026-12-16): make the task pop-up look like ClickUp's task view.** Bruno shared a ClickUp screenshot and liked it. Eight cards are on the MyCRM project board, each with the reference and the details. **Cards 1-3 are built together in the PR "Task pop-up like ClickUp"** (the Tags row waits for card 5); cards 4-8 are built in the PR "Clients on Pipeline and Tasks, task boards, My tasks", not yet tested on live. Order:
1. Two-column layout: title, properties, description and subtasks on the left; a comments/activity panel always visible on the right with the comment box fixed at the bottom; bigger pop-up (high).
2. Big title and plain description edited in place, saved on blur or after a short pause, no Save button (high).
3. Properties as label and value rows: Status (coloured pill), Assignees, Dates, Priority (flag), Tags, each opening a small picker on click; keep keyboard access and touch (high).
4. Start date next to the due date: new migration `start_date` (check start <= due), in the Dates row, the card and the API (medium).
5. Tags: migration, picker in the Tags row, tags on the card and in the API (medium).
6. Activity lines in the comments panel ("You set priority to High, 19:09"): a log table written by the update actions and the API, shown with the comments; use `src/lib/dates.ts` (medium).
7. Header bar with project / task, previous and next task arrows and a close button (low).
8. Subtasks as a section under the description with "Add subtask" as a plain row, checkboxes and a count; checklist, attach file and dependencies are later ideas, not now (low).
Keep the dark theme rules (the zinc scale is remapped, see section 4) and test on iPad and phone: the pop-up must still fit and not scroll sideways. Bruno's testing chat will check each PR live and move the cards.

Suggested next (offered to Bruno, not yet chosen): the small fixes above in one PR; projects closer to ClickUp (filters by assignee/priority/due date, a "my tasks" page, overdue link on Home, more API endpoints); show a company's/deal's projects on its page; auto-refresh on Home/Calendar/Contacts/Quotes; hardening.

Other known limits: drag and drop does not work on touch (use the dropdown and ↑ ↓); no offline mode; the home-screen app keeps its own login; position halving loses precision after ~50 moves into the same gap (noted in code).

## 7. Reminders and ClickUp

Scheduled reminders only reach a live session: Supabase access-token renewal (Tuesdays), Gmail reconnect (Wednesdays, because of Testing mode), backup download (Fridays; Settings → download backup, the free Supabase plan has no backups). ClickUp: earlier work was tracked there (tags `claude` for Claude's work, `you` for Bruno's), but the daily MCP limit was hit and there are no ClickUp tasks for work after Fix 7; the new in-app Projects board replaces that idea.

## 8. Where things live

`src/app/(app)/<area>/` pages and server actions; `src/lib/` pure logic with tests (`*.test.ts`); `src/lib/supabase/` clients (`admin.ts` is service role, server only); `src/app/api/v1/` token API; `supabase/migrations/` SQL; `supabase/tests/run.py` DB security tests; `src/i18n/index.ts` all strings (add every key to both `en` and `ptPT`); `src/app/globals.css` dark theme tokens (accent `#5560e8`, `bg-accent`), `src/proxy.ts` session refresh and login redirect (excludes `api/v1/`, the manifest and image files).

## 9. Two sessions: one writes code, one tests live

- **Local session (Claude Code on Bruno's Mac, VS Code):** writes code, runs `tsc`, lint, unit tests and the build, opens PRs with `gh pr create`. It has no login or token for the live site, so it cannot test logged-in pages or the API. It can still `curl` public things (`curl -sI <live url>/login | grep x-vercel-id` should read `dub1`) and read deployments and build logs through the Vercel connector (runtime logs carry no request timings).
- **Cloud session (has the API token as a network secret for the live host):** tests the live site after a PR is merged and Vercel has deployed. It reads this file first, then calls `/api/v1` with `curl` (the proxy adds the token) and drives the app in a browser. Report what was checked and what was not (never claim an iPad or real-device check that was not done).
- **Hand-off between them:** every PR body ends with a short "Test on live" list (page, click, what should happen). The cloud session works through the list. If the PR is still open it posts the result as a comment on the PR; if the PR is already merged it updates section 10 of this file instead (push straight to `main`, no PR). Local does not merge or deploy; Bruno merges.
- **Secrets:** tokens and passwords never go through chat or into the repo. The live URL is kept out of this file on purpose; the cloud session already has it.

Rules for testing on live: read-only by default (GET pages, `GET /api/v1/*`). Any write uses only a throwaway `@test.invalid` user in its own organization and is cleaned up as in section 4. That is the one exception to "never write to the production database" in `CLAUDE.md`, allowed only because section 4 already requires it; anything else on live data needs Bruno's say-so first. The API token is bound to a staff user and cannot delete, so API writes to the MyCRM project board are fine, but do not touch other projects.

## 10. Live test results (merged PRs)

Newest first. One block per PR, with the date, what was checked, what was not, and anything odd. Open PRs get a PR comment instead.

### PR "Name in Settings, language stays, refused pop-ups reopen", live check after the merge (2026-12-18): 58 of 61 passed, one real problem found (team names)

Deploy READY on main `fbfbaa0` (includes the follow-up commit that fixed the tester's two small findings), Vercel runtime errors: none. Throwaway owner and staff (`@test.invalid`) in a throwaway organization, deleted afterwards; real data after: 5 tasks, 40 project tasks, 1 API token, 1 organization, no profile has a name set, test users and organization gone.
- Works on live: Settings "Your name" for owner and staff (menu shows it at once and after reload, clearing or only spaces goes back to the email handle, 80-character cap, HTML shown as text, the staff's save does not touch the owner's); "Saved." now under "Your name"; language switch stays on Companies, Tasks, Pipeline (query kept), a project, Quotes and Settings; the language action with a Referer on another site, no Referer, garbage, `//evil.example.com` and a backslash path never leaves the site; refused pop-ups reopen with the typed text and a message (Contacts duplicate email twice, Quotes without company, Pipeline contact from another company, Tasks with a title of only spaces), Escape and reload behave, Portuguese message, phone; no page scroll on Pipeline at 1280x900, 1440x800, 820x900, 1920x1080 and on the project board at 1280x900 and 1440x900; no sideways scroll on 11 pages x 3 widths x en/pt.
- **Problem: the assignee list and the history show emails, not names, on live.** The server lookup in `src/lib/team.ts` reads `public.profiles` with the service role, and live has no SELECT grant for `service_role` on that table (checked with `has_table_privilege`), so it silently falls back to emails. Local test database grants everything, so it passed there. Fix is one migration line (section 6). No data was touched.
- The three counted failures: the two above (assignee list, history) and one test of mine (a task with an empty date is blocked by the browser; the spaces-only title case passes on live).
- Moved to Done on the board: language stays, refused pop-ups reopen, "Saved." heading, Referer hardening. Still In review: "Name in the top-bar menu". New high card for the grant.
- Not checked: Safari, a real phone or iPad, the names in the assignee list and history after the grant.

### PR "Visual fixes: tablet Pipeline height, New automation button", live check after the merge (2026-12-18): passed (35 checks, 0 real failures)

Deploy READY on main `a054a91`, Vercel runtime errors: none. Tested with a throwaway owner and staff (`@test.invalid`) in a throwaway organization, deleted afterwards; real data checked after: 5 tasks, 38 project tasks, 1 API token, 1 organization, test users and organization gone. Same checks passed on a local copy of the PR head before the merge.
- Pipeline column ends 24 px above the bottom of the screen at 820x900, 820x1180, 1024x768, 1280x720, 1280x900, 1440x900 and 1920x1080; a 32-card column scrolls inside itself; re-fits when the window is resized, after choosing a client, after switching language, after opening and closing New deal and when coming back by the menu links; the height does not jump while loading; drag between stages persists; Tasks board unchanged; no sideways page scroll on 11 pages at 390, 820 and 1280.
- Automations: button and pop-up title say "+ New automation" / "New automation" in English and "+ Nova automação" / "Nova automação" in Portuguese; creating works; fits on a phone.
- One of my own checks ("page not taller than the screen") failed by design: the page is 944 px tall on a 900 px screen because of the language footer (about 44 px). Not a bug of the PR, noted in section 6.
- Moved to Done on the board: "Pipeline column on tablet-size screens ends below the screen", "Automations button should say '+ New automation'". Still To do: name in the menu, pop-ups that lose typed text, language switch redirect.
- Not checked: Safari, a real iPad, real data.

### PR "Visual pass: name menu, pop-up forms, scrolling boards", live check after the merge (2026-12-18): all passed (60 checks, 0 failures)

Deploy READY on main `dd18837` (`dub1`), Vercel runtime errors: none. Tested with a throwaway owner and staff (`@test.invalid`) and made-up data in a throwaway organization, deleted afterwards; real data checked after: 5 tasks, 33 project tasks (26 + the 7 visual cards), 1 API token, 1 organization, test users and organization gone. The same 60 checks ran before the merge on a local copy, with the same result.
- Welcome line gone; name menu (Settings, Sign out) opens and closes with Escape, click outside and the keyboard, works in Portuguese, inside the hamburger menu on a phone, staff sees own name, Sign out works.
- Language footer on 11 pages, bottom right, pt-PT/en switch works.
- Pipeline: "+ New deal" pop-up (Escape, click outside, x, empty title stays open, create works); stages in one row that scrolls sideways; drag between stages persists; a 32-card Lead column scrolls inside itself and ends inside the screen; same for Tasks and the project board.
- Pop-ups: new company (invalid NIF shows the error inside it), new contact, Import CSV, Create quote, Automations. Companies, Contacts and Quotes are tables; quote badges Draft grey, Sent blue, Accepted green, Rejected red.
- No sideways page scroll on 11 pages at 390, 820 and 1280 px in English and Portuguese.
- Not fixed from the tester's PR comment (Bruno decides): (1) the name in the menu is the part of the email before the @, which can be an odd handle; better a name field in Settings; (2) on tablet-size screens the Pipeline column ends 95 px below the screen (820x900); (3) the Automations button says "+ Automations", should be "+ New automation"; (4) pop-ups that close on submit lose what was typed if the server refuses it.
- Not checked: Safari, a real iPhone or iPad, a screen reader, real data, slow network.

### PR "API author, lighter refresh, owner-only subtasks", live check after the merge (2026-12-17): all passed (29 checks, 0 failures)

Migration 0025 was run on live by the tester at Bruno's request, before the merge (dry run in a rolled-back transaction first). After the merge (deploy READY, main `b7445cb`) the tester used throwaway owner and staff accounts (`@test.invalid`) and a throwaway API token in a throwaway organization, all deleted afterwards. Real data checked after: 5 tasks, 26 project tasks, 1 real API token, 0 test users, test organization gone. Vercel runtime errors: none.
- API: `PATCH /tasks/:id` with a token saves (200); `tags ["Web","web","x"]` is stored as `["Web","x"]`.
- History: the API changes show the token's user (owner sees "You", staff sees the owner's email), never "Someone".
- Tags field: "a, A, b" becomes "a, b" on blur, saved, still "a, b" after reload.
- Comments: with 106 comments on one task, the pop-up shows the newest 100 (99 numbered ones plus the newest) and hides the oldest.
- Subtasks: owner can add, tick and delete (Project and Tasks pop-ups, delete survives reload). Staff can add and tick but has no × (both pop-ups).
- Staff opens Pipeline, Tasks, My tasks, Projects, a project and Home: all 200.
- Not checked: the 50-line history cap (needs many edits on one task), `npm run test:db`, Safari or a real device, Portuguese text on the new screens, the real refresh load over time.
- Note for the coding chat: section 2 still says 0025 is applied only after Bruno runs it; it is applied now (remove the bold note and list it with the others).

### PR "Clients on Pipeline and Tasks, task boards, My tasks", live check after the merge (2026-12-17): all passed (90 checks, 0 failures)
Merged and deployed (commit status success, `x-vercel-id` of `/login` has `dub1`), migrations 0022, 0023 and 0024 all applied on live. Tested on the live site with a throwaway owner and a throwaway staff user in their own organization (made-up data), in Chrome; Vercel shows no runtime errors in the 1 h of testing. All cleaned up afterwards (0 test users, throwaway organization gone; real data intact: 5 tasks, 22 project tasks, the MyCRM project, 1 API token).
- Pipeline: client list (All clients 4); picking Padaria shows its 2 deals (its own plus the contact-only one, so the old Pipeline/Tasks mismatch is fixed on live) and the top numbers follow; All clients brings everything back.
- Tasks: To do, In progress and Done hold the right cards, `Deal: <name>` on cards, same client names as Pipeline, client filter works; Done lowers Home's "Overdue tasks" (1 to 0) and moving back restores it (1). Pop-up: notes, subtask and comment still there after reload.
- Project task: start date after due is refused with a message, before it is saved and kept after reload; tags "web, design" show on the card; start to due on the card; history lines written for start date, tags and priority as "value · time"; header shows project / task with arrows; subtasks show 1/2; priority filter and "Clear filters" work.
- My tasks (assigned project task plus overdue follow-up), projects listed on the Company and Deal pages, backup download holds the new tables (`task_subtasks`, `task_comments`, `project_task_activity`).
- Auto-refresh brings an outside change in within 9 s; reopening a task at 0, 300 and 700 ms shows the typed text; with saves aborted the pop-up says "Could not save. Try again" and Try again saves; offline 15 s on Tasks, Project and Pipeline keeps the page on screen and it carries on afterwards.
- Staff: no Delete on tasks, can comment, own change shows as "You"; Portuguese has no English leftovers and says "Tu"; phone 390, iPad 820 and 1180, wide 1920: no sideways scroll, pop-ups fit, comment box reachable; 13 other pages return 200, no 5xx.
- Not checked: Safari or a real iPad/iPhone (Chrome at emulated sizes), restoring a backup on live (not safe on a non-empty account; restore round trip passed on the local copy), API calls with a throwaway token on live, creating staff accounts through Settings, real data and real-user speed, the board cards were not moved (not asked).
- Still open (low, from the pre-merge review): API changes have no author in the history ("Someone"), API tags are not case-de-duplicated, history and comments load in full on every 5 s refresh, staff can delete subtasks.

### PR "Clients on Pipeline and Tasks, task boards, My tasks" (2026-12-17): tested BEFORE merge, no blocker, one inconsistency, SQL now applied live
Written at Bruno's request while the PR is still open. Full report: the tester chat's scratchpad (`REPORT_PR68.md`, not in the repo). The PR's SQL (migrations 0022 and 0023) **was applied on live later on 2026-12-17 at Bruno's request**, as one committed block after a dry run: live now has `tasks.status/priority`, `project_tasks.start_date/tags`, `task_subtasks`, `task_comments`, `project_task_activity`, both triggers and the new `restore_backup`. Checked afterwards: 5 tasks and 22 project tasks intact, 0 with NULL or inconsistent status, live API 200. A copy of both tables and the old `restore_backup` was saved in the tester's scratchpad, plus an undo script; the backup from Settings was not downloaded (no login in the cloud session). The PR itself is still unmerged and the live site was not clicked through with real data. Test on live after the merge.
- Live Supabase, real schema, one transaction rolled back: the PR's SQL applies cleanly. Real rows after the backfill: 5 tasks, 0 with NULL status, 0 where status and `done_at` disagree. Old-app flows still work after it (insert without status, old Done button, old reopen). Status trigger, RLS (other organization sees nothing, staff cannot delete tasks or the owner's comments), start-before-due check, history log (nobody can write or edit it), cascade on task and organization delete, `restore_backup` with an old and a new style backup: all as intended. After the run: no new columns or tables, 0 test users (checked).
- Local copy of the stack (real Postgres 17 and PostgREST, stand-in login, migrations 0001-0023, made-up data) with the PR's production build in Chrome: Pipeline and Tasks client lists, task boards and Done to Home overdue count, task and project pop-ups (notes, dates, subtasks, comments, start date, tags, history, arrows), project filters, My tasks, projects on Company and Deal pages, backup download and a simulated restore, offline 15 s, auto-refresh with typing, reopen at 0/300/700 ms, save failure and retry, owner vs staff, English and Portuguese, phone, iPad and wide: all passed. `npm test` 49 pass, lint, build pass.
- Wrong or doubtful, ranked:
  1. **Pipeline and Tasks pick the client differently.** A deal with only a contact is listed under the person in Pipeline, but a task with only that contact is listed under the contact's company in Tasks, so one client shows under two names. Suggest: in Pipeline use the contact's company when the deal has none.
  2. Deploy order trap: merging before the SQL breaks Tasks and Projects (documented in the PR, not enforced).
  3. `tasks.status` and `priority` are nullable; `update tasks set status = null` leaves a task in no column (the app never does this). Suggest `NOT NULL` after the backfill.
  4. History line reads "You · Start date: 19/12/2026, 17/12/2026, 04:33" (value then time, both dates). "Você" reads Brazilian for pt-PT.
  5. Changes through the API are logged with no author (shown "Someone"); API tags are not de-duplicated by case like the app's; the tags field keeps duplicates on screen until reload.
  6. History, comments and subtasks load in full on every 5 s refresh, and Tasks asks the login service once per member per refresh when any task has a comment. Fine today, cap it before it grows.
  7. Staff can delete subtasks (same as project subtasks, migration 0018) although section 1 says deleting is owner-only.
  8. The PR is large (34 files, six features plus a lint fix).
- Re-test of the updated PR head (commit "Same client name in Pipeline and Tasks, clearer history line, status and priority required", 2026-12-17): findings 1, 3 and part of 4 are fixed. Pipeline and Tasks now list the same clients (Ana's contact-only deal counts under her company), history reads "value · time", Portuguese says "Tu". `npm test` 49, lint, build pass. The new migration 0024 (NOT NULL on `tasks.status` and `priority`) was dry-run on live in a rolled-back transaction: old-style inserts, old Done button and reopen still work, `status = null` and `priority = null` updates are refused; **0024 was applied on live afterwards on 2026-12-17 at Bruno's request** (checked: both columns NOT NULL, 5 tasks intact, live API 200). Still open: findings 5 to 8 (API author in history, case-duplicate tags, unbounded history load, staff deleting subtasks).
- Not checked: the live site with real data and the real deploy, Safari or a real iPad/iPhone, `npm run test:db` (needs the SQL live first), the offline fix compared with `main`, staff creation and the real login service, Gmail, quotes, performance on a big database. Chrome at emulated sizes only.
- Odd: the Supabase token on the cloud session expired overnight (401) and was replaced through `request_credential`; the Supabase access-token renewal reminder (Tuesdays) exists for this. The board card "TEST task (safe to delete)" created for testing is still on the MyCRM board (the API cannot delete it).

### Fix: task text lost when reopening a task right after closing it (2026-12-16): all passed
Throwaway owner and staff on the live site, after the merge deployed. The same checks were first commented on the PR while it was open (`npm test`: 44 pass). Cards "Task pop-up: reopening right after closing shows the old text" and "Task view: big title and description edited in place" went to Done.
- Type "BASE plus FIRST", close with X, reopen after 0, 300 and 700 ms: it shows that text every time; add " plus SECOND", close, reload: the database has all of it (before the fix the 300 ms case lost FIRST).
- Quick reopen after rename, priority change, setting and clearing the date, removing the assignee: each shows the new value at once and is saved. First save slower than the second (delayed 2.5 s): the database ends with the second text. After an outside change and the auto-refresh the pop-up shows the outside text. Saves failing after closing: the board shows "Could not save...", reopening shows the last saved text, typing saves again when it works.
- Regression: the 28 checks of the pop-up PR pass again on live.
- The outside change in the test was a database update standing in for `PATCH /api/v1/tasks/:id` (the real API token belongs to the real organisation, so I did not use it).
- Found, not from this PR: offline for about 5 seconds the board turns blank (card on the board, see section 6). Not checked: the brief old status after a quick reopen, Safari, a real iPad or phone.

### Task pop-up like ClickUp, cards 1-3 (2026-12-16): all checks passed, one bug found
Throwaway owner and staff on the live site, after the merge deployed. The same checks were first commented on the PR while it was open. Cards "two-column layout" and "properties as rows" went to Done; "big title and description edited in place" stays In review until the bug below is fixed.
- No Save button. Closing right after typing by Esc, by outside click and by X saves the text; after about 2 s it shows "Saved."; rename with Enter works and clearing the title brings the old one back. Offline shows "Could not save. Try again" and keeps the text, Retry saves it.
- Due date (shown dd/mm/yyyy), clear date, assignee, priority, status (the card moves column): each saves alone, nothing else changes, also after reload. Subtasks, comments (author and `dd/mm/yyyy, hh:mm`), delete comment work. Staff can edit and has no Delete. Tab reaches all pickers (the date takes 4 presses: day, month, year, calendar).
- iPad portrait (820) and landscape (1180) and phone (390): the pop-up fits, no sideways scroll, tapping the date does not break it, a comment was posted from the phone view. No console errors (apart from the expected one while offline).
- **Bug (data loss, small window):** reopening the same task within about 1 s of closing it shows the old text, and typing on top of it loses the previous edit. Reproduced on live (see section 6 and the card). Reopening after 1 s or more is fine.
- Not checked: Safari, a real iPad or phone (the native date picker), the done status colour, a 20,000-character description.

### European dates and singular wording (2026-12-16): all passed
Throwaway owner and staff on the live site, after the merge deployed, in English and in Portuguese. The same checks were first commented on the PR while it was open (`npm test`: 40 pass).
- dd/mm/yyyy on Tasks and Home, the quote list, both quote PDFs (English and Portuguese), the project card due date, and Settings token "expires". `dd/mm/yyyy, hh:mm` (Lisbon time) on the contact timeline, a project comment and the token "last used". No ISO dates left in lists. The helper also gives 13:00 Lisbon for 12:00 UTC in July.
- "1 Contact" / "2 Contacts" ("1 Contacto" / "2 Contactos"); "1 day" / "3 days" ("1 dia" / "3 dias") on Automations; Reports "20 days" / "20 dias". No console errors.
- Not checked: the "last synced" date on Settings (no mailbox in the test org); the native date pickers (they follow the browser language); a one-day sales cycle on Reports (code reading only).

### To-do fixes: duplicate NIF, company/contact check, API project edit, Team tests (2026-12-16): all passed
Throwaway owner and staff on the live site, after the merge deployed. The same checks, plus the English read-through, were first commented on the PR while it was open (`npm test`: 39 pass).
- Duplicate NIF: a fresh NIF saves; the same NIF again says "A company with this NIF already exists." (pt: "Já existe uma empresa com este NIF."), keeps the typed values; a malformed NIF still says "Invalid NIF."; two companies with 999999990 still work.
- Mismatched company/contact (company changed behind the form): new deal, edit deal, new quote and edit quote are each refused with the message and nothing is saved. An old mismatched deal still saves a title change. A contact with no company goes with any company.
- API: `PATCH /api/v1/projects/:id` name+description 200, `internal: true` clears `company_id`, empty body 400, another organization's project 404, no token 401. Token expiry: Settings shows "expires: <date one year out>"; a token aged 366 days gets 401, a fresh one works. The cloud session's real token was created 2026-12-11, so it works until 2027-12-11.
- English read-through of 15 pages: three wording nits (see section 6). Not checked on live: a staff user hitting the refusals; a quote created from a deal with an already mismatched pair; Portuguese pages beyond the NIF message.
- Careful when testing the API from the cloud session: the cloud proxy may add the real token on that host (a header-less `curl` got 200), so check that a throwaway token really returns the throwaway project before sending any PATCH.

### Projects: Delete in the menu, no overview page (2026-12-14): all passed
Throwaway owner and staff on the live site, after the merge deployed. The same checks were first commented on the PR while it was open.
- `/projects` with no cookie opens the first project by name; the top-menu Projects reopens the last one used; if that project was deleted it falls back to the first, no error; with no projects it shows "No projects yet".
- Owner menu: Edit and a red "Delete project" with a confirm (cancel keeps it, OK deletes it and its tasks and lands on another project). Staff menu: Edit only. Old delete button under the board is gone. Internal badge readable. Create from "+" opens the new board. Phone menu fits; no console errors.
- Not checked: the failed-create error message (the form blocks an empty name first); the last_project cookie when another user logs in on the same browser.

### Projects fill the screen, long titles wrap (2026-12-14): all passed
Throwaway owner on the live site, after the merge deployed. The same checks were first commented on the PR while it was open.
- Board columns equal width: 237 px at 1280, 397 px at 1920; no sideways scroll at any size.
- A card with TOKEN_ENCRYPTION_KEY and a 78-character word with no spaces both wrap inside their card and column.
- Home, Contacts and Tasks keep the 1024 px column; Home to Projects to Home switches width and ends narrow.
- iPad 820 and phone 390: no sideways scroll, open-task pop-up opens and fits; no console errors.
- Not checked: a one-frame width flash on a slow connection. Odd but not from this PR: the "Internal" badge on the project title is dark on dark.

### Projects look like ClickUp: sidebar, tasks first, pop-ups (2026-12-14): all passed
Throwaway owner and staff on the live site, after the merge deployed. Earlier rounds were commented on the PR while it was open (it found the Edit menu click doing nothing, the unreadable sidebar heading and the missing "N open" counts; all fixed before merge).
- Sidebar lists projects with open-task counts (done tasks not counted). Hover `⋯` (always visible on touch) opens a menu with Edit; the Edit pop-up opens filled with the clicked project, saves name, description, company, deal and internal, and is fresh on every open.
- Heading is readable, overview cards show "N open", staff can open Edit, phone layout fits, no console errors.
- Not checked: a failed save losing typed text (code reading only).

### Faster CSV import and backup (2026-12-14): all passed
Throwaway owner on the live site, after the merge deployed (commit "Faster CSV import and backup").
- CSV of 62 rows into an org with 30 existing contacts: result line "29 created, 30 updated, 2 skipped", exactly as expected. The existing email listed twice ended with the last row's values (name, phone, job title); all 30 existing contacts got the new values; the 29 new contacts exist once each; the second row for a new email and the row without a name were the 2 skipped; an unrelated contact was untouched.
- Backup: 200 JSON, the same 16 tables, row counts equal the database for every table checked (contacts 62/62, companies, deals, quotes, quote items, tasks, automations, email templates, organizations).
- Scale: a second CSV of 1,200 rows (30 updates + 1,170 new) imported in about 1.8 s ("1170 created, 30 updated, 0 skipped"). Backup with 1,232 contacts (more than one 1,000-row page, read in parallel) returned all 1,232 with distinct ids, in about 0.7 s.
- Not checked: a file with a company column that matches existing companies, a file with a bad row inside a chunk of new contacts, a real customer-sized file, staff access to the import.
- Throwaway user, organization and contacts deleted afterwards.

### Optional timing logs for database calls (2026-12-14): works, database is not the main cost
`TIMING_LOGS=1` was set in Vercel (Production) and the merge deployed. Throwaway owner clicked through the app; `[timing]` lines read from the runtime logs and added per request (calls are partly parallel, so the sum is an upper bound on database wait and a lower bound on the page).

| Flow | DB calls | Sum of ms | Slowest call | Browser wall time (from the cloud sandbox) |
|---|---|---|---|---|
| Open Home | 6 | 326 | 122 (HEAD tasks) | 475-726 ms |
| Open Tasks | 7 (6 once the JWKS key is cached) | 274 (224) | 114 (automations) | 664 ms |
| Open Pipeline | 4 | 238 | 70 (deals) | 345-508 ms |
| Open Quotes | 3 | 97 | 42 (companies) | 395-458 ms |
| Open a contact | 5 | 149 | 49 (memberships) | 518-738 ms |
| Create a task (POST, then the page re-renders) | 1 + 6 | 50 + 156 | 50 | click to settled about 0.5 s |
| Mark a task done (POST re-renders in the same request) | 7 | 214 | 39 | click to settled 526 ms |
| Create a quote (POST, then the quote page) | 1 + 8 | 46 + 239 | 75 (quote_items) | click to quote page 744 ms |

- Every single call is 17-122 ms, most 20-50 ms. A page is 3-8 calls, 100-330 ms of database time against 350-750 ms of wall time, so most of the wait is outside the database (network from the sandbox, rendering, the login proxy). This was measured from the cloud sandbox, not from Bruno's iPad.
- Tasks and Home each query `deals` twice; Tasks also loads every contact and deal on every render. Cheap to trim, but each is only 20-35 ms.
- The 5 s auto-refresh on Tasks and Pipeline costs 4-6 calls (about 145-225 ms) per refresh while the tab is open.
- The log line's `region` field read `cle1` for most requests and `dub1` for some, while `x-vercel-id` of `/login` said `dub1`. Checked afterwards: the production deployment lists `regions: ["dub1"]` in the Vercel API, and call latencies of 20-50 ms fit that; the `region` field in the log lines is probably not the function region. Not resolved beyond that.
- `TIMING_LOGS` was later set to `0` in Vercel, which turns it off (the code only logs for `1`).
- Throwaway user and data deleted afterwards. Not checked: any other page, a phone, a slow network.

### Fewer database round trips per page (2026-12-14): all passed
- Functions run in Dublin: `x-vercel-id` of `/login` contains `dub1`.
- Owner (throwaway user): Home, Tasks, Settings, contact, deal, company and Automations return 200 and show the delete buttons.
- Staff (throwaway user): the same seven pages return 200 with 0 delete buttons.
- Backup download: 200 JSON for the owner, 403 for staff.
- Load times measured from the cloud sandbox: about 300-1000 ms per page (Home 724 ms owner, 412 ms staff). Includes the sandbox's network path and there is no "before" figure, so it says nothing about the gain.
- Not checked: other staff actions, a real phone or iPad. Throwaway users were deleted afterwards.
