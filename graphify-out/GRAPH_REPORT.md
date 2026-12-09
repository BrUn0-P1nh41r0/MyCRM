# Graph Report - MyCRM  (2026-12-09)

## Corpus Check
- 16 files · ~2,086 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .ico 1)

## Summary
- 93 nodes · 132 edges · 8 communities (6 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `de3e5bbf`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- package.json
- compilerOptions
- actions.ts
- dependencies
- next
- scripts
- AGENTS.md
- MyCRM

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `next` - 8 edges
3. `getT()` - 6 edges
4. `createClient()` - 6 edges
5. `scripts` - 5 edges
6. `@supabase/ssr` - 4 edges
7. `signIn()` - 4 edges
8. `LoginForm()` - 4 edges
9. `Home()` - 4 edges
10. `getLocale()` - 4 edges

## Surprising Connections (you probably didn't know these)
- `LoginForm()` --indirect_call--> `signIn()`  [INFERRED]
  src/app/login/form.tsx → src/app/actions.ts
- `signIn()` --calls--> `createClient()`  [EXTRACTED]
  src/app/actions.ts → src/lib/supabase/server.ts
- `signOut()` --calls--> `createClient()`  [EXTRACTED]
  src/app/actions.ts → src/lib/supabase/server.ts
- `LoginPage()` --calls--> `LoginForm()`  [EXTRACTED]
  src/app/login/page.tsx → src/app/login/form.tsx
- `LoginPage()` --calls--> `getT()`  [EXTRACTED]
  src/app/login/page.tsx → src/i18n/index.ts

## Import Cycles
- None detected.

## Communities (8 total, 2 thin omitted)

### Community 0 - "package.json"
Cohesion: 0.12
Nodes (21): eslintConfig, devDependencies, eslint@^10, eslint-config-next@16.5.1, tailwindcss@4.3.3, @tailwindcss/turbopack@4.3.3, @types/node@^20, @types/react@^19 (+13 more)

### Community 1 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 2 - "actions.ts"
Cohesion: 0.27
Nodes (12): setLocale(), signIn(), signOut(), LoginForm(), LoginPage(), Home(), dictionaries, getLocale() (+4 more)

### Community 3 - "dependencies"
Cohesion: 0.15
Nodes (11): dependencies, next@16.5.1, react@19.3.1, react-dom@19.3.1, @supabase/ssr@^0.12.7, @supabase/supabase-js@^2.120.0, react, react-dom (+3 more)

### Community 4 - "next"
Cohesion: 0.22
Nodes (5): nextConfig, next, geistMono, geistSans, metadata

### Community 5 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `package.json`, `actions.ts`, `dependencies`?**
  _High betweenness centrality (0.255) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.1225296442687747 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `compilerOptions` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._