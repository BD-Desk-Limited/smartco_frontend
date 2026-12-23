# smartco_frontend

SmartCo's business app: the console for admins and managers (branches, products, materials, stock,
purchases, production, staff, shifts, customers, reports, the online store) and the sales point
(the till, offline included). Next.js 16, React 19, Tailwind CSS. The API is the
`Backend_Smartco` repo.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build (also checks every page compiles)
npm run lint
npm run search-index   # rebuilds the page search index from the pages' "// @search" lines
```

`.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/api   # already ends in /api: services never add it again
NEXT_PUBLIC_FRONTEND_URL=http://localhost:3000
NEXT_PUBLIC_SMARTCO_CUSTOMER_URL=...            # the customer app (online store links)
NEXT_PUBLIC_WEBSITE_URL=...
NEXT_PUBLIC_SUPPORT_EMAIL=...
NEXT_PUBLIC_NODE_ENV=development
REPORT_TIMEZONE=Africa/Lagos
```

## Docs

- `src/app/pages/pagesdoc.md`: every page, who may open it, and the plan feature it needs.
- `docs/support-manual/`: the SmartCo Support Manual for support staff (`manual.html`, built into
  `SmartCo-Support-Manual.pdf` with `node docs/support-manual/build-pdf.cjs`). Update it, its
  change log and its version with every change users or support would notice.
- The backend's `docs/` folder: sign-in and permissions, plans and billing, keys, set-up.

## Version

The app's version lives in one place: `APP_CACHE_VERSION` at the top of `public/sw.js`. Bump it
for each release: devices then drop their old offline caches, and the welcome screen shows the new
number (`next.config.mjs` reads it into `NEXT_PUBLIC_APP_VERSION`). `sw.js` is a plain service
worker script, so never add `export` or `module.exports` to it. More in
`src/app/pages/pagesdoc.md` (App version).

## Notes

- The package is an ES module: Node scripts in this repo must be `.mjs` or `.cjs`.
- Spreadsheets: ExcelJS builds templates and bulk sheets only when downloaded; SheetJS reads uploads.
- Confirmations use the app's modal (`useConfirm`), never the browser's `confirm` / `alert`.
