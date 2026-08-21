# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server (Vite HMR)
npm run build        # Type-check then build (tsc -b && vite build)
npm run typecheck    # TypeScript check only, no emit
npm run lint         # ESLint
npm run preview      # Preview production build
```

No test runner is configured — the project has no test suite yet.

## Architecture

**Karel IPC Eğitim Portalı** — a React 19 + TypeScript SPA for managing IPC training records (IPC-A-610, J-STD-001, IPC-7711/7721, IPC/WHMA-A-620) at Karel Elektronik.

### Data flow

```
Backend REST API
  └─► RTK Query (baseApi → injectEndpoints)
        └─► React component hooks (useGetGeneralTrainingsQuery, etc.)
```

All API calls go through a single `createApi` instance in `src/services/baseApi.ts`. Feature APIs are attached via `injectEndpoints` — never create a second `createApi`. Direct `fetch`/`axios` calls in components are forbidden; everything must go through RTK Query.

The base URL is controlled by `VITE_API_BASE_URL` env var (defaults to `http://localhost:3001/api`).

### State management

Redux store (`src/store/index.ts`) holds only RTK Query cache — no feature slices yet. Always use `useAppDispatch` and `useAppSelector` from `src/store/hooks.ts` instead of the raw hooks.

### Routing

`src/router/AppRouter.tsx` uses React Router v7's `createBrowserRouter` (data router API). All routes are children of `AppLayout`, which renders `<Outlet />` for page content. Current routes:

| Path | Page |
|---|---|
| `/` | GeneralTrainings (temp — will be Dashboard) |
| `/genel-egitimler` | GeneralTrainings |
| `/egitim-almasi-gerekenler` | RequiredTrainings |
| `/egitim-olustur` | CreateTraining |
| `/arsiv` | Placeholder |

### Layout

`src/components/layout/AppLayout.tsx` provides a fixed sidebar (64px wide on desktop, slide-in on mobile) + sticky header. Add nav items to the `NAV_ITEMS` array to extend the sidebar.

### Styling conventions

- Tailwind CSS with **semantic color tokens** defined as CSS custom properties (e.g. `bg-primary`, `text-muted-foreground`, `bg-card`). The full token set is in `tailwind.config.js` and CSS vars live in `src/index.css`.
- Never use raw hex/rgb colors — always use the semantic tokens.
- Conditional class merging: use `cn()` from `src/lib/utils.ts` (wraps `clsx` + `tailwind-merge`).

### Type system

`src/types/index.ts` is the single source for domain types (`Personel`, `EgitimKaydi`, `ApiError`, etc.). `any` is forbidden — the `RawTrainingResponse` interface in `trainingApi.ts` exists specifically to avoid `any` when handling unpredictable backend shapes.

Backend responses are in Turkish snake_case; the frontend uses English camelCase. Transformation happens in `transformTrainingList()` inside `src/services/trainingApi.ts` — this is the only place where snake_case → camelCase mapping should occur.

### Form pattern

`CreateTraining` uses `react-hook-form` + `zod` (via `@hookform/resolvers/zod`). Cross-field validation (e.g. "at least one target audience") uses Zod's `.refine()` with an explicit `path` to surface errors at the right field.

### CSV export

`GeneralTrainings` exports UTF-8 BOM CSV (`;` separator) so Turkish characters render correctly in Excel. The BOM prefix `﻿` is intentional.
