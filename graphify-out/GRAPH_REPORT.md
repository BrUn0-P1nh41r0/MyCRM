# Graph Report - MyCRM  (2026-12-10)

## Corpus Check
- 37 files · ~6,975 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .ico 1)

## Summary
- 175 nodes · 353 edges · 12 communities (10 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `4343c4a3`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- compilerOptions
- actions.ts
- pipeline/page.tsx
- next
- scripts
- AGENTS.md
- MyCRM
- createClient
- csv.ts
- companies/page.tsx
- react

## God Nodes (most connected - your core abstractions)
1. `createClient()` - 36 edges
2. `getT()` - 20 edges
3. `compilerOptions` - 17 edges
4. `next` - 16 edges
5. `text()` - 8 edges
6. `Pipeline()` - 8 edges
7. `createCompany()` - 7 edges
8. `scripts` - 6 edges
9. `react` - 6 edges
10. `updateDeal()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `createCompany()` --calls--> `createClient()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/supabase/server.ts
- `CompanyForm()` --indirect_call--> `createCompany()`  [INFERRED]
  src/app/(app)/companies/form.tsx → src/app/(app)/actions.ts
- `importContacts()` --calls--> `parseContactsCsv()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/csv.ts
- `ImportForm()` --indirect_call--> `importContacts()`  [INFERRED]
  src/app/(app)/contacts/import-form.tsx → src/app/(app)/actions.ts
- `move()` --calls--> `moveDeal()`  [EXTRACTED]
  src/app/(app)/pipeline/board.tsx → src/app/(app)/actions.ts

## Import Cycles
- None detected.

## Communities (12 total, 2 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.07
Nodes (34): eslintConfig, dependencies, next@16.5.1, papaparse@^5.7.1, react-dom@19.3.1, @supabase/ssr@^0.12.7, @supabase/supabase-js@^2.120.0, devDependencies (+26 more)

### Community 1 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 2 - "actions.ts"
Cohesion: 0.17
Nodes (16): nextConfig, next, setLocale(), signOut(), CompanyPage(), DealPage(), AppLayout(), Home() (+8 more)

### Community 3 - "pipeline/page.tsx"
Cohesion: 0.16
Nodes (12): moveDeal(), Board(), move(), BoardDeal, Pipeline(), DealValue, OPEN, Stage (+4 more)

### Community 4 - "next"
Cohesion: 0.33
Nodes (3): geistMono, geistSans, metadata

### Community 5 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

### Community 8 - "createClient"
Cohesion: 0.17
Nodes (22): addInteraction(), addTag(), createContact(), createDeal(), dealFields(), deleteCompany(), deleteContact(), deleteDeal() (+14 more)

### Community 9 - "csv.ts"
Cohesion: 0.26
Nodes (6): GET(), CONTACT_COLUMNS, ContactRow, parseContactsCsv(), safe(), toContactsCsv()

### Community 10 - "companies/page.tsx"
Cohesion: 0.39
Nodes (5): createCompany(), CompanyForm(), Companies(), cleanNif(), isValidNif()

### Community 11 - "react"
Cohesion: 0.43
Nodes (5): react@19.3.1, react, signIn(), LoginForm(), LoginPage()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `actions.ts` to `package.json`, `pipeline/page.tsx`, `next`, `createClient`, `companies/page.tsx`?**
  _High betweenness centrality (0.284) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07254623044096728 - nodes in this community are weakly interconnected._
- **Why does `createClient()` connect `createClient` to `actions.ts`, `pipeline/page.tsx`, `csv.ts`, `companies/page.tsx`, `react`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.048) - this node is a cross-community bridge._