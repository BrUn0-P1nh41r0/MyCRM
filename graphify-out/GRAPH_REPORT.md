# Graph Report - MyCRM  (2026-12-09)

## Corpus Check
- 31 files · ~5,144 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .ico 1)

## Summary
- 146 nodes · 273 edges · 11 communities (9 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `58bc5491`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- compilerOptions
- actions.ts
- @supabase/ssr
- next
- scripts
- AGENTS.md
- MyCRM
- createClient
- csv.ts
- contacts/page.tsx

## God Nodes (most connected - your core abstractions)
1. `createClient()` - 28 edges
2. `compilerOptions` - 17 edges
3. `getT()` - 16 edges
4. `next` - 14 edges
5. `createCompany()` - 7 edges
6. `text()` - 6 edges
7. `scripts` - 5 edges
8. `react` - 5 edges
9. `importContacts()` - 5 edges
10. `Contacts()` - 5 edges

## Surprising Connections (you probably didn't know these)
- `createCompany()` --calls--> `cleanNif()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/nif.ts
- `createCompany()` --calls--> `isValidNif()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/nif.ts
- `CompanyForm()` --indirect_call--> `createCompany()`  [INFERRED]
  src/app/(app)/companies/form.tsx → src/app/(app)/actions.ts
- `importContacts()` --calls--> `parseContactsCsv()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/csv.ts
- `importContacts()` --calls--> `createClient()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/supabase/server.ts

## Import Cycles
- None detected.

## Communities (11 total, 2 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.08
Nodes (33): eslintConfig, dependencies, next@16.5.1, papaparse@^5.7.1, react@19.3.1, react-dom@19.3.1, @supabase/supabase-js@^2.120.0, devDependencies (+25 more)

### Community 1 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 2 - "actions.ts"
Cohesion: 0.16
Nodes (17): nextConfig, next, setLocale(), signIn(), signOut(), AppLayout(), Home(), LoginForm() (+9 more)

### Community 3 - "@supabase/ssr"
Cohesion: 0.40
Nodes (3): @supabase/ssr@^0.12.7, @supabase/ssr, config

### Community 4 - "next"
Cohesion: 0.33
Nodes (3): geistMono, geistSans, metadata

### Community 5 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 8 - "createClient"
Cohesion: 0.21
Nodes (17): addInteraction(), addTag(), createCompany(), createContact(), deleteCompany(), deleteContact(), removeTag(), text() (+9 more)

### Community 9 - "csv.ts"
Cohesion: 0.21
Nodes (8): GET(), CONTACT_COLUMNS, ContactRow, parseContactsCsv(), safe(), toContactsCsv(), cleanNif(), isValidNif()

### Community 10 - "contacts/page.tsx"
Cohesion: 0.53
Nodes (3): importContacts(), ImportForm(), Contacts()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `actions.ts` to `package.json`, `@supabase/ssr`, `next`, `createClient`, `contacts/page.tsx`?**
  _High betweenness centrality (0.291) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08067226890756303 - nodes in this community are weakly interconnected._
- **Why does `createClient()` connect `createClient` to `csv.ts`, `actions.ts`, `contacts/page.tsx`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._