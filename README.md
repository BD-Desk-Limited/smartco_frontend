# smartco_frontend

A powerful app for businesses to manage inventory, sales, and remote orders. Features include real-time stock tracking, point-of-sale (POS) systems, customer-facing screens, and online ordering. Streamline operations, access sales analytics, and integrate with payment gateways and devices for a seamless retail or restaurant experience.

## Version

The app's version lives in one place: `APP_CACHE_VERSION` at the top of `public/sw.js`. Bump it
for each release: devices then drop their old offline caches, and the welcome screen shows the new
number (`next.config.mjs` reads it into `NEXT_PUBLIC_APP_VERSION`). `sw.js` is a plain service
worker script, so never add `export` or `module.exports` to it. More in
`src/app/pages/pagesdoc.md` (App Version).

