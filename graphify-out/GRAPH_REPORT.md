# Graph Report - MyCRM  (2026-12-10)

## Corpus Check
- 54 files · ~12,114 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .ico 1)

## Summary
- 247 nodes · 562 edges · 12 communities (10 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 3 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a4af8f8a`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- compilerOptions
- actions.ts
- csv.ts
- quote-pdf.ts
- createClient
- AGENTS.md
- MyCRM
- createClient
- next
- companies/page.tsx
- contacts/page.tsx

## God Nodes (most connected - your core abstractions)
1. `createClient()` - 60 edges
2. `getT()` - 30 edges
3. `next` - 23 edges
4. `compilerOptions` - 17 edges
5. `Calendar()` - 11 edges
6. `renderQuotePdf()` - 11 edges
7. `text()` - 9 edges
8. `Pipeline()` - 8 edges
9. `getLocale()` - 8 edges
10. `createCompany()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `createCompany()` --calls--> `createClient()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/supabase/server.ts
- `CompanyForm()` --indirect_call--> `createCompany()`  [INFERRED]
  src/app/(app)/companies/form.tsx → src/app/(app)/actions.ts
- `createContact()` --calls--> `createClient()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/supabase/server.ts
- `updateContact()` --calls--> `createClient()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/supabase/server.ts
- `deleteContact()` --calls--> `createClient()`  [EXTRACTED]
  src/app/(app)/actions.ts → src/lib/supabase/server.ts

## Import Cycles
- None detected.

## Communities (12 total, 2 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.08
Nodes (31): eslintConfig, devDependencies, eslint@^10, eslint-config-next@16.5.1, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3, @types/node@^20, @types/papaparse@^5.5.2 (+23 more)

### Community 1 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 2 - "actions.ts"
Cohesion: 0.10
Nodes (31): setLocale(), signIn(), signOut(), deleteTask(), setTaskDone(), Calendar(), Entry, AppLayout() (+23 more)

### Community 3 - "csv.ts"
Cohesion: 0.13
Nodes (9): papaparse@^5.7.1, papaparse, GET(), CONTACT_COLUMNS, ContactRow, parseContactsCsv(), safe(), toContactsCsv() (+1 more)

### Community 4 - "quote-pdf.ts"
Cohesion: 0.18
Nodes (15): QuotePage(), money(), GET(), cents(), eur(), lineNet(), fmtDate(), L (+7 more)

### Community 5 - "createClient"
Cohesion: 0.23
Nodes (15): deleteCompany(), CompanyPage(), GET(), addItem(), createQuote(), deleteItem(), deleteQuote(), lang() (+7 more)

### Community 8 - "createClient"
Cohesion: 0.11
Nodes (29): addInteraction(), addTag(), createContact(), createDeal(), createTask(), dealFields(), deleteContact(), deleteDeal() (+21 more)

### Community 9 - "next"
Cohesion: 0.10
Nodes (16): nextConfig, dependencies, next@16.5.1, pdfkit@^0.21.0, react-dom@19.3.1, @supabase/ssr@^0.12.7, @supabase/supabase-js@^2.120.0, next (+8 more)

### Community 10 - "companies/page.tsx"
Cohesion: 0.31
Nodes (7): createCompany(), CompanyForm(), Companies(), saveSettings(), text(), cleanNif(), isValidNif()

### Community 11 - "contacts/page.tsx"
Cohesion: 0.36
Nodes (5): react@19.3.1, react, importContacts(), ImportForm(), Contacts()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `package.json`, `actions.ts`, `quote-pdf.ts`, `createClient`, `createClient`, `companies/page.tsx`, `contacts/page.tsx`?**
  _High betweenness centrality (0.267) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08143939393939394 - nodes in this community are weakly interconnected._
- **Why does `createClient()` connect `createClient` to `actions.ts`, `csv.ts`, `quote-pdf.ts`, `createClient`, `companies/page.tsx`, `contacts/page.tsx`?**
  _High betweenness centrality (0.184) - this node is a cross-community bridge._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.1 - nodes in this community are weakly interconnected._
- **Why does `getT()` connect `actions.ts` to `quote-pdf.ts`, `createClient`, `createClient`, `companies/page.tsx`, `contacts/page.tsx`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `actions.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09528214616096208 - nodes in this community are weakly interconnected._
- **Should `csv.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.12857142857142856 - nodes in this community are weakly interconnected._