# SmartCo frontend: pages

Every route in the app, who may open it, and which plan feature it needs. The rules themselves live
in the code (the components named here, `src/utilities/accountArea.jsx`,
`src/components/account/common/PageAccessRequirement.jsx`, `src/utilities/planFeatures.jsx`); this
is the map. Support staff use the manual in `docs/support-manual/` instead.

## Stack

- Next.js 16 (App Router), React 19, Tailwind CSS. Pages are client components (`'use client'`).
- A PWA: `public/sw.js` caches the app for offline use at the sales point (see App version below).
- The API: `NEXT_PUBLIC_API_URL` (it already ends in `/api`; services never add `/api` again),
  calls in `src/services/`, the token in `sessionStorage`.

## Layouts and providers

- `src/app/layout.js` (every page): `ThemeProvider`, `AuthProvider`, `AccountThemeProvider`,
  `InternetStatusProvider`, `SetupProvider`, `CompanyDataProvider`, and `TransactionSyncInitializer`
  (sends the till's offline sales when back online).
- `src/app/pages/account/admin/layout.js`: `AdminShell` (sidebar on md+, bottom bar on phones) with
  the bulk upload, create-product and drafts providers.
- `src/app/pages/account/manager/layout.js`: the manager shell. Many manager pages reuse the admin
  components; `useAccountArea()` tells a component which side it is on and fixes its links.

## Who may open what

- **Admin pages:** the admin role plus the page's permission (`useAreaAccess('<permission>')` or
  `PageAccessRequirement('admin', '<permission>')`). The super admin and `All_Access` pass every one.
  The sidebar (`src/components/account/admin/shell/adminMenu.jsx`) shows an item only with the same
  permission (`requiredAccess`).
- **Manager pages:** the manager role (`PageAccessRequirement('manager', '')`); the same component
  on the admin side checks the admin permission instead. Managers see only their own branches.
- **Sales point:** staff (sellers, and managers or admins signed in at the till).
- **Plan features:** `<FeatureGate feature="...">` on the page, `feature` on a menu item or report
  tab, or `plan.has('...')` in a component. Without the feature the page shows an upgrade hint. See
  the backend's `docs/PLANS_AND_BILLING.md`.
- No plan in force: only the subscription page (and Reports during the grace days) for those who
  manage the subscription; everyone else sees "subscription needed".

## Public pages

| Route | What it is |
|---|---|
| `/` | Sends to `/pages/splash/splash1` |
| `/offline` | Shown by the service worker when a page is not cached |
| `/pages/splash/splash1`, `splash2` | Intro screens |
| `/pages/splash/splash3` | Welcome: log in, sign up, the sales point, the app version |
| `/pages/splash/open-pages/customer-self-registration` | A customer registers from the QR code on a receipt |
| `/screen` | The kitchen screen (Premium `self_service`): a device signed in with the business name and a screen code, not anyone's account (`isOpenPath` in `src/contexts/authContext.jsx`) |
| `/pages/auth/login` | Console sign-in (email, OTP, MFA) |
| `/pages/auth/login/sales-point`, `.../login-new` | Sales point sign-in (staff ID and PIN) and first sign-in on a device |
| `/pages/auth/sign-up` | A new business |
| `/pages/auth/verify-otp` | The emailed / SMS code |
| `/pages/auth/forgot-password`, `reset-password` | Password reset |
| `/pages/auth/authorize-device` | Approving a new device |
| `/pages/auth/login-attempt-notification` | "Was this you?" from the sign-in alert email |
| `/pages/auth/logout-all-devices` | The emailed "log out everywhere" link |
| `/pages/auth/unsubscribe` | A customer opting out of messages |

## Admin (`/pages/account/admin`)

| Route | Permission | Plan feature | What it is |
|---|---|---|---|
| `/` (dashboard) | any | some cards | Today's sales, alerts, stock take, transfers, staff flags, cost alerts, month outlook |
| `/branch-management` (+ `create-branch`, `create-branch/bulk`, `.../review-upload`, `edit-branch`, `view-branch-details`) | `Branch_Management` | | Branches, bands, hours, shifts and service target; bulk upload from the template |
| `/tax-management` (+ `create-tax-band`, `edit-tax-band`, `vat-report`) | `Tax_Management` | | Tax bands and their rates; the VAT report |
| `/manage-materials` (+ `view-materials`, `view-material-details`, `create-material`, `edit-material`, grouped (prepared) material pages, `bulk-material-upload`, `bulk-upload-review`) | `Materials_Management` | packs: `pack_sizes` | Materials, recipes, packs, storage; bulk upload and bulk update |
| `/product-management` (+ `create-new-product`, `edit-product`, `product-details`) | `Products_Management` | | Products, components, prices per band, where sold; bulk update |
| `/purchases` (+ `new-purchase`, `suppliers`, `supply`) | `Purchases_And_Supply` | | Purchases; suppliers with the supplier import |
| `/inter-branch-transfers` | `Inter-Branch_Transfers` | `transfers` | Stock transfers |
| `/stock-take` | `Materials_Management` | `stock_takes` | Counting one stock take (`?id=`); stock takes are started from the inventory reports' Stock Reconciliation tab |
| `/users-management` (+ `create-user`, `create-bulk-user`, `bulk-upload-review`, `edit-user`, `user-details`, `permissions`, `past-users`, `role-changes`) | `Users_Management` | | Staff, permissions and their log, deleted users, two-signature role changes |
| `/my-customers` | `Customer_Management` | | The customer list and the customer import |
| `/my-customers/customer-groups`, `customer-rewards`, `message-customer` | `Customer_Management` | `customer_engagement` | Groups, rewards (promos), messages and campaigns |
| `/my-customers/receipt-notes` | `Customer_Management` | | The business's notes on receipts |
| `/my-shifts` | `Shift_Management` | `shifts` (turning off is open) | Shifts at every branch |
| `/cash-reconciliation` | `Finance_Management` | `cash_reconciliation` | Cash declarations, pickups and cash-ups for finance |
| `/expenses` | `Expenses_Management` | | Indirect costs (used by Net profit) |
| `/online-store` | `Online_Store_Management` | `online_store` | The store: branches, listing, groups, links, payouts, store settings |
| `/screens` | `Branch_Management` | `self_service` | Screen codes for the kitchen screen, kiosk and waiting screen; who is signed in, sign out, the log (listed without the feature too, so screens can be signed out) |
| `/reports` | `Reports` | some tabs | Sales reports |
| `/reports/inventory` | `Reports` | some tabs | Stock levels (with bulk set levels), reconciliation, movements, conversions, waste |
| `/reports/profit` | `Reports` | some tabs | Gross profit, bridge, net profit, packaging, insights |
| `/reports/operations` | `Reports` | `operational_reports` (+ Pro tabs) | Speed of service, pending orders, staffing, voids, product projection |
| `/reports/staff` | `Reports` | `staff_reports` | The cashier scorecard |
| `/subscription` | | | Only forwards to My Profile's Subscription tab (Paystack returns payers here, `?reference=`) |
| `/my-profile` | any | | Own details, password, PIN, sessions, MFA; the Subscription tab (super admin / `Subscription_Management`) |

## Manager (`/pages/account/manager`)

All need the manager role; data is limited to the manager's branches.

| Route | Plan feature | What it is |
|---|---|---|
| `/` | | The manager dashboard |
| `/product-management` (+ `product-details`) | | Products at their branches (read) |
| `/manage-materials` (+ `view-materials`, `view-material-details`, `view-grouped-materials`) | | Materials (read), packs |
| `/purchases` (+ `new-purchase`) | | Recording purchases |
| `/conversions` | `production` | Recording production (the table form) and reviewing staff's |
| `/waste` | | Recording waste (the table form, barcode scan) and approving it (Approve all) |
| `/stock-take` | `stock_takes` | Stock takes at their branches |
| `/inter-branch-transfers` | `transfers` | Transfers to and from their branches |
| `/my-customers` (+ `customer-groups`, `message-customer`) | groups / messages: `customer_engagement` | Customers, the customer import |
| `/my-staffs` | `staff_positions` | Putting staff on the till or a production station |
| `/my-shifts` | `shifts` | Shifts at their branches |
| `/cash-reconciliation` | `cash_reconciliation` | Cash declarations |
| `/expenses` | (`Expenses_Management` given to the manager) | Indirect costs at their branches |
| `/online-store` | `online_store` | Their branches' stores |
| `/screens` | `self_service` | Screen codes and screens at their branches |
| `/reports`, `/reports/inventory`, `/reports/profit`, `/reports/operations`, `/reports/staff` | as the admin tabs | Reports for their branches |
| `/my-profile` | | Own details, sales point PIN, sessions |

## Sales point (`/pages/account/sales-point`)

| Route | What it is |
|---|---|
| `/` | The till (works offline); production staff get the production station instead (`staff_positions`) |
| `/new-customer-registration` | Registering a customer at the till |
| `/change-pin` | Changing the staff PIN |

## App version

- The app's version is set in one place only: `APP_CACHE_VERSION` at the top of `public/sw.js`
  (e.g. `'v0.0.1'`). There is no version in `package.json`.
- The service worker names its caches with it, so bumping it makes every device drop the old
  cached pages and assets on its next visit.
- `next.config.mjs` reads it from `sw.js` when the app starts or builds and makes it available as
  `process.env.NEXT_PUBLIC_APP_VERSION`; the welcome screen shows it ("Version: ...").
- `sw.js` is a plain service worker script, not a module: never add `export` or
  `module.exports` to it (the worker would fail to install and offline use would stop).
- To release: bump `APP_CACHE_VERSION`, then build. In `next dev`, restart to see the new number.

## Conventions

- A route is a folder with a `page.jsx` that renders one component from `src/components/`; each
  page carries an `// @search` line of words the app's page search matches.
- Components by area under `src/components/account/` (`admin/`, `manager/`, `seller/`, `common/`).
- Confirmations use `useConfirm` (`common/ConfirmModal.jsx`), never `window.confirm` / `alert`.
- Spreadsheets: upload templates in `src/utilities/uploadTemplates.jsx`, bulk update sheets in
  `src/utilities/bulkUpdateSheets.jsx` (ExcelJS loaded only when a file is made).
- Every change that users or support would notice also goes in the support manual
  (`docs/support-manual/manual.html`, its change log and version; rebuild the PDF with
  `node docs/support-manual/build-pdf.cjs`).
