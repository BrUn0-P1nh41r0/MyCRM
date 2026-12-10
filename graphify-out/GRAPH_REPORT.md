# Graph Report - MyCRM  (2026-12-10)

## Corpus Check
- 43 files · ~8,607 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .ico 1)

## Summary
- 198 nodes · 428 edges · 11 communities (9 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c10efa92`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- compilerOptions
- actions.ts
- pipeline/page.tsx
- next
- calendar/page.tsx
- AGENTS.md
- MyCRM
- createClient
- csv.ts
- companies/page.tsx

## God Nodes (most connected - your core abstractions)
1. `createClient()` - 43 edges
2. `getT()` - 24 edges
3. `next` - 18 edges
4. `compilerOptions` - 17 edges
5. `Calendar()` - 11 edges
6. `text()` - 9 edges
7. `getLocale()` - 8 edges
8. `Pipeline()` - 8 edges
9. `createCompany()` - 7 edges
10. `todayLisbon()` - 7 edges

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

## Communities (11 total, 2 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.09
Nodes (29): eslintConfig, devDependencies, eslint@^10, eslint-config-next@16.5.1, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3, @types/node@^20, @types/papaparse@^5.5.2 (+21 more)

### Community 1 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 2 - "actions.ts"
Cohesion: 0.12
Nodes (24): nextConfig, next, setLocale(), signIn(), signOut(), deleteTask(), setTaskDone(), CompanyPage() (+16 more)

### Community 3 - "pipeline/page.tsx"
Cohesion: 0.16
Nodes (12): moveDeal(), Board(), move(), BoardDeal, Pipeline(), DealValue, OPEN, Stage (+4 more)

### Community 4 - "next"
Cohesion: 0.33
Nodes (3): geistMono, geistSans, metadata

### Community 5 - "calendar/page.tsx"
Cohesion: 0.33
Nodes (8): Calendar(), Entry, iso(), monthGrid(), monthKey(), parseMonth(), shiftMonth(), todayLisbon()

### Community 8 - "createClient"
Cohesion: 0.15
Nodes (25): addInteraction(), addTag(), createContact(), createDeal(), createTask(), dealFields(), deleteCompany(), deleteContact() (+17 more)

### Community 9 - "csv.ts"
Cohesion: 0.10
Nodes (19): dependencies, next@16.5.1, papaparse@^5.7.1, react@19.3.1, react-dom@19.3.1, @supabase/ssr@^0.12.7, @supabase/supabase-js@^2.120.0, papaparse (+11 more)

### Community 10 - "companies/page.tsx"
Cohesion: 0.27
Nodes (5): createCompany(), CompanyForm(), Companies(), cleanNif(), isValidNif()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `actions.ts` to `package.json`, `pipeline/page.tsx`, `next`, `calendar/page.tsx`, `createClient`, `csv.ts`, `companies/page.tsx`?**
  _High betweenness centrality (0.284) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08602150537634409 - nodes in this community are weakly interconnected._
- **Why does `createClient()` connect `createClient` to `actions.ts`, `pipeline/page.tsx`, `calendar/page.tsx`, `csv.ts`, `companies/page.tsx`?**
  _High betweenness centrality (0.116) - this node is a cross-community bridge._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
- **Why does `getT()` connect `actions.ts` to `createClient`, `companies/page.tsx`, `pipeline/page.tsx`, `calendar/page.tsx`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `actions.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1226890756302521 - nodes in this community are weakly interconnected._
- **Should `csv.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10144927536231885 - nodes in this community are weakly interconnected._