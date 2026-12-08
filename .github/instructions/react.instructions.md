---
applyTo: "packages/web/**"
paths:
  - "packages/web/**"
---

# React and SSR

Repo-wide rules (Query cache and invalidation, `unwrap()`, per-request `getRouter()`, UI tests) are in `AGENTS.md`; this file adds what only the web needs.

- Server state lives in TanStack Query only: never copied into `useState`, never fetched in `useEffect`. Hooks in `src/hooks/` own the query; export its `queryOptions` when a route loader needs it.
- Every input that changes the response is in the query key (`['posts', { page, pageSize }]`).
- Derive during render; `useEffect` only to sync with something outside React.
- Conditional rendering uses a ternary or an explicit boolean, never `count && …`.
- React Compiler is not enabled: keep existing `useMemo`/`useCallback`/`memo` and add one only for a measured cost.
- `toSorted`/`toReversed` over mutating `sort`/`reverse`.
- Any new dependency is asked first. Reuse `src/components/ui/` (Base UI), `cn`, Hugeicons and TanStack Form before adding anything.
- Routes are files in `src/routes/`. A new public page that should be prerendered is added to `pages` in `vite.config.ts`; a private page goes under `_authenticated`.
- Browser-only APIs never run during SSR.
- A page that reads server data shows its loading, empty and error states.
- UI copy states the state or the action: titles ≤ 5 words, descriptions one short clause, no hedging.
