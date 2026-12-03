# Frontend

React 19 + TypeScript + Vite app. No router — view switching is done with local
state in `App.tsx` (a `tab` state toggles between the Congress and Executive
pages).

## Commands

- `npm run dev` — dev server (proxies `/api` to `http://localhost:8000`, so the
  FastAPI backend must be running for data to load)
- `npm run build` — typecheck (`tsc -b`) + production build into `dist/`
- `npm run lint` — oxlint
- `npm run preview` — serve the production build locally

## Structure

- `src/App.tsx` — entry component, tab navigation, ZIP search form
- `src/ExecutivePage.tsx` — executive branch page (president/VP cards + wealth chart)
- `src/ExecutiveWealthChart.tsx` — stacked-area chart of wealth-share history with presidential term bands
- `src/OfficialDetail.tsx` — member profile page (terms, voting record, wealth during service)
- `src/WealthDivision.tsx` — line chart + summary table for a given service period
- `src/utils.ts` — shared helpers (`safeUrl`, `GROUPS` wealth-group definitions)
- `src/App.css` — all styles (plain CSS, no framework)

## Conventions

- All styling lives in `App.css`; reuse existing class names (`card`, `terms`,
  `wealth-*`, `muted`, `error`) before adding new ones.
- API responses are fetched relative to `/api/...`; never hardcode the backend
  host — Vite proxies it in dev.
- Sanitize external URLs through `safeUrl()` before rendering them in `href`/`src`.
