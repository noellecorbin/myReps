# Frontend

React 19 + TypeScript + Vite app with Redux Toolkit (`src/store.ts` — `app`
slice holds `tab` and `zip`; typed `useAppSelector`/`useAppDispatch` hooks)
and Chakra UI v3 (custom theme in `src/defineConfig.tsx` translating
`theme.css` tokens; `system` wraps the app in both `main.tsx` and
`entry-server.tsx`).
View switching is driven by the `tab` state in the store. `ZipLookup` keeps a
local draft seeded from `app.zip` and only dispatches `setZip` once 5 digits
are entered, so the last complete ZIP survives tab switches.

## Commands

- `npm run dev` — dev server (proxies `/api` to `http://localhost:8000`, so the
  FastAPI backend must be running for data to load). Client-only, no SSR.
- `npm run build` — typecheck (`tsc -b`) + client build into `dist/` + SSR bundle
  into `dist/server/`
- `npm run start` — production SSR server (`server.mjs`, port 3000, proxies
  `/api` to `API_URL` or `http://localhost:8000`)
- `npm run lint` — oxlint
- `npm run preview` — serve the production build locally

## Structure

- `src/App.tsx` — entry component, tab navigation, ZIP search form
- `src/entry-server.tsx` — SSR entry (`renderToString` of the app for `server.mjs`)
- `server.mjs` — zero-dependency Node SSR server: serves `dist/`, renders
  `index.html` via the SSR bundle, proxies `/api` to the backend
- `src/store.ts` — Redux Toolkit store (`app` slice: `tab`, `zip`) and typed hooks
- `src/defineConfig.tsx` — Chakra UI v3 theme (`defineConfig` tokens mirroring `theme.css`) exported as `system`
- `src/ExecutivePage.tsx` — executive branch page (president/VP cards)
- `src/DemographicsPage.tsx` — demographics tab page (wealth-division chart)
- `src/ElectionsPage.tsx` — elections tab page (upcoming elections for the stored ZIP: candidates + ballot questions)
- `src/components/WealthDecadeChart.tsx` — grouped bar chart of wealth-group shares averaged by decade
- `src/WealthChart.tsx` — fetches the full wealth-division series and renders `WealthDecadeChart`
- `src/OfficialDetail.tsx` — member profile page (terms, voting record)
- `src/utils.ts` — shared helpers (`safeUrl`, `WEALTH_SPLIT` group definitions, `sumShares`, `decadeAverages`)
- `src/App.css` — all styles (plain CSS, no framework)

## Conventions

- All styling lives in `App.css`; reuse existing class names (`card`, `terms`,
  `wealth-*`, `muted`, `error`) before adding new ones.
- API responses are fetched relative to `/api/...`; never hardcode the backend
  host — Vite proxies it in dev.
- Sanitize external URLs through `safeUrl()` before rendering them in `href`/`src`.
