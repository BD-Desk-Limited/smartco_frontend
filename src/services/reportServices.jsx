'use client';

// Reports page: admins (Reports access) and branch managers (only their branches). One function
// per report tab. A manager's requests go to the manager routes (/reports/manager/...): the
// server checks the manager role there, and Reports access on the admin ones.
const API = process.env.NEXT_PUBLIC_API_URL;

// the signed-in user's role, from the login token (no request needed)
const roleFromToken = () => {
  try {
    const token = sessionStorage.getItem('token') || '';
    const payload = token.split('.')[1];
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(json).role || null;
  } catch {
    return null;
  }
};

// '/reports/sales/total' -> '/reports/manager/sales/total' for managers (the dashboard's stock
// alerts and expiring batches are shared, not under /manager)
const SHARED = [
  '/reports/inventory/stock-alerts',
  '/reports/inventory/expiring',
];
const reportPath = (path) =>
  roleFromToken() === 'manager' &&
  path.startsWith('/reports/') &&
  !SHARED.some((shared) => path.startsWith(shared))
    ? path.replace(/^\/reports\//, '/reports/manager/')
    : path;

const post = async (path, body) => {
  try {
    const response = await fetch(`${API}${reportPath(path)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionStorage.getItem('token')}`,
      },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data };
    return {
      error: payload?.message || 'Could not load the report, please try again',
    };
  } catch (error) {
    console.error('Report request failed:', error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// filters: { from, to, branchIds: [] (empty = all), compare: null | { from, to },
//            exclude: null | { aboveAmount, scheduledOrders, shifts },
//            taxBasis: 'gross' | 'net', discounts: 'include' | 'exclude' }, dates 'YYYY-MM-DD'
// (taxBasis / discounts: which figure each sale counts for, see the reports' Gross/Net and discount
// switches; the server defaults to gross, discounts included). exclude.shifts: the Shift filter
// (shift ids, a Pro feature), sent on its own as `shifts`: it rides in `exclude` so every tab
// already reloads when it changes.
const toBody = ({
  from,
  to,
  branchIds = [],
  compare,
  exclude,
  taxBasis,
  discounts,
}) => ({
  from,
  to,
  ...(branchIds.length ? { branchIds } : {}),
  ...(compare ? { compare: { from: compare.from, to: compare.to } } : {}),
  ...(exclude?.aboveAmount || exclude?.scheduledOrders
    ? {
        exclude: {
          aboveAmount: exclude.aboveAmount || null,
          scheduledOrders: Boolean(exclude.scheduledOrders),
        },
      }
    : {}),
  ...(exclude?.shifts?.length ? { shifts: exclude.shifts } : {}),
  ...(taxBasis || discounts
    ? { basis: { tax: taxBasis || 'gross', discounts: discounts || 'include' } }
    : {}),
});

// -> { totals: { totalSales, transactionCount, averagePerTransaction, branchesWithSales, branchCount },
//      compareTotals (null without compare), change (% per figure, null without compare),
//      cash: { totalSales, depositsReceived, depositsApplied, refundsPaid, expectedCollections,
//              actualCollections, difference, heldForScheduledOrders: { count, paid, ... } },
//      currency, filters: { branches } }
export const fetchTotalSalesReportService = (filters) =>
  post('/reports/sales/total', toBody(filters));

// Daily Sales: one row per day (each period at most 92 days), compare day 1 with day 1.
// -> { days: [{ date, sales, transactions, average }], compareDays, totals, compareTotals, change,
//      maxDays, currency, filters }
export const fetchDailySalesReportService = (filters) =>
  post('/reports/sales/daily', toBody(filters));

// Customer Sales: linked customers against walk-ins, new against returning, top customers by spend.
// -> { totals: { sales, transactions, linked, walkIn, customers, newCustomers, returningCustomers,
//      newSales, returningSales, perCustomer, visitsPerCustomer, repeatCustomers }, compareTotals,
//      change, customers: [{ _id, name, customerNumber, sales, transactions, visits, lastVisit,
//      isNew, share, compare }], customerCount, customerLimit, basis, ..., currency, filters }
export const fetchCustomerSalesReportService = (filters) =>
  post('/reports/sales/customers', toBody(filters));

// Basket analysis: items per sale, basket sizes and products bought together.
// -> { totals: { sales, value, averageValue, unitsPerSale, productsPerSale, multiProductSales,
//      multiProductShare }, compareTotals, change, buckets: [{ key, label, sales, share, value,
//      averageValue, compare }], pairs: [{ a, b, sales, ofA, ofB, ofAll }], basis, ..., currency }
export const fetchBasketReportService = (filters) =>
  post('/reports/sales/baskets', toBody(filters));

// Sales by Branch: every branch the viewer can see, with its sales, transactions, average, sellers
// and trading days. -> { branches: [{ _id, name, sales, transactions, average, discount, sellers,
//      tradingDays, perTradingDay, share, compare, change }], totals, compareTotals, change, basis,
//      exclude, excluded, compareExcluded, currency, filters }
export const fetchBranchSalesReportService = (filters) =>
  post('/reports/sales/branches', toBody(filters));

// Sales by Month: Daily Sales by calendar month (at most 24 months a period).
// -> { months: [{ date: 'YYYY-MM', sales, transactions, average, discount, tradingDays,
//      perTradingDay, days, partial }], compareMonths, totals: { sales, transactions, average,
//      discount, months, monthsWithSales, perMonth, tradingDays, perTradingDay, best }, compareTotals,
//      change, basis, exclude, excluded, compareExcluded, maxMonths, currency, filters }
export const fetchMonthlySalesReportService = (filters) =>
  post('/reports/sales/monthly', toBody(filters));

// Sales by Product Category: Sales by Product added up by category ('none' = Uncategorised).
// -> { categories: [{ _id, name, revenue, quantity, promoQuantity, products, linesWithoutTax, top,
//      share, compare }], totals, compareTotals, change, basis, includePromoItems, exclude, excluded,
//      compareExcluded, currency, filters }
export const fetchCategorySalesReportService = ({
  includePromoItems = false,
  ...filters
}) =>
  post('/reports/sales/categories', {
    ...toBody(filters),
    ...(includePromoItems ? { includePromoItems: true } : {}),
  });

// Sales by Seller: each seller's sales, transactions and average (the Gross/Net and discount switches
// apply). -> { sellers: [{ _id, name, staffId, role, sales, transactions, average, share, compare,
//      change }], totals: { sellers, sales, transactions, average }, compareTotals, change, basis,
//      exclude, excluded, compareExcluded, currency, filters }
export const fetchSellerSalesReportService = (filters) =>
  post('/reports/sales/sellers', toBody(filters));

// One seller's sales by month or day (day only up to 92 days).
// -> { seller, granularity, rows: [{ date, sales, transactions, average }], compareRows, totals,
//      compareTotals, bestMonth: { date, sales, transactions, aboveAverage }, change, basis, currency }
export const fetchSellerTrendService = ({
  sellerId,
  granularity = 'month',
  ...filters
}) =>
  post('/reports/sales/sellers/trend', {
    ...toBody(filters),
    sellerId,
    granularity,
  });

// Sales by Hour: the period's sales by hour of the day (0-23, every day added up).
// days: 'all' | 'weekdays' | 'weekends'
// -> { hours: [{ hour, sales, transactions, average, discount }], compareHours, totals: { sales,
//      transactions, average, activeHours, discount }, compareTotals, change, basis, days, exclude,
//      excluded, compareExcluded, timezone, currency, filters }
export const fetchHourlySalesReportService = ({ days = 'all', ...filters }) =>
  post('/reports/sales/hourly', {
    ...toBody(filters),
    ...(days !== 'all' ? { days } : {}),
  });

// Sales by Product: each product's units and revenue (line value before sale discounts and tax).
// categoryIds: [] = every category.
// -> { products: [{ _id, name, imageURL, category, quantity, revenue, orders, share, compare }],
//      totals, compareTotals, change, categories, exclude, excluded, compareExcluded, currency, filters }
// includePromoItems: units given free as promo rewards count in the quantity (never in revenue)
export const fetchProductSalesReportService = ({
  categoryIds = [],
  includePromoItems = false,
  ...filters
}) =>
  post('/reports/sales/products', {
    ...toBody(filters),
    ...(categoryIds.length ? { categoryIds } : {}),
    ...(includePromoItems ? { includePromoItems: true } : {}),
  });

// The period's sales split by the payment methods that paid for them (a sale paid partly by
// transfer and partly in cash counts under both, by amount; what was not paid is `unpaid`):
// -> { methods: [{ value, label, offered }], days: [{ date, sales, transactions, unpaid,
//      methods: { [method]: { amount, sales } } }], compareDays, totals, compareTotals, change,
//      exclude, excluded, compareExcluded, currency, filters }
// No Gross/Net or discount basis: these are the amounts customers actually paid.
export const fetchPaymentTypeSalesReportService = ({
  from,
  to,
  branchIds,
  compare,
  exclude,
}) =>
  post(
    '/reports/sales/payment-types',
    toBody({ from, to, branchIds, compare, exclude })
  );

// Scheduled orders for the period (no comparison):
// -> { reconciliation, collectionsByMethod, openAtEnd, cancelledInPeriod, currency, filters }
export const fetchScheduledOrdersReportService = (filters) =>
  post(
    '/reports/sales/scheduled-orders',
    toBody({ ...filters, compare: null })
  );

// The scheduled orders list: open and needing a refund whatever their date, plus orders cancelled or
// refunded in the period. List options (all optional):
//   listBranchIds: [] narrows the list to some of the report's branches ([] = all of them)
//   status: 'all' | 'scheduled' | 're-scheduled' | 'cancelled' | 'refunded' | 'needs-refund'
//   page (from 1), pageSize (max 100), all: true for every row (export)
// -> { orders (one page), pagination: { page, pageSize, total, totalPages }, statusCounts,
//      summary: { open, overdue, held } (the report's branches), canManage, currency, truncated, filters }
export const fetchOpenScheduledOrdersService = ({
  listBranchIds = [],
  status = 'all',
  page = 1,
  pageSize,
  all = false,
  ...filters
}) =>
  post('/reports/sales/scheduled-orders/open', {
    ...toBody(filters),
    ...(listBranchIds.length ? { listBranchIds } : {}),
    status,
    page,
    ...(pageSize ? { pageSize } : {}),
    ...(all ? { all: true } : {}),
  });

// ---------- Inventory reports

const send = async (method, path, body) => {
  try {
    const response = await fetch(`${API}${reportPath(path)}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionStorage.getItem('token')}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data, message: payload.message };
    return {
      error: payload?.message || 'Something went wrong, please try again',
    };
  } catch (error) {
    console.error('Report request failed:', error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// Material Stock Levels. type: 'all' (raw + prepared materials) | 'raw' | 'prepared' | 'product';
// the period is what average daily use is worked out over.
// -> { rows: [{ kind, type, item: { _id, name, unit, category }, branch: { _id, name }, stock,
//      used, perDay, daysLeft (null: not used), level: { name, colour, stockDays, alert },
//      nearestExpiry, lastReconciledAt }], days, filters: { branches }, canEdit: { material, product } }
export const fetchStockLevelsService = ({ from, to, branchIds = [], type }) =>
  post('/reports/inventory/stock-levels', {
    from,
    to,
    type,
    ...(branchIds.length ? { branchIds } : {}),
  });

// the status levels of all materials / products (item null) or of one item
// -> { kind, item, own, all, defaults, canEdit }
export const fetchStockLevelSettingsService = ({ kind, item = null }) =>
  send(
    'GET',
    `/reports/inventory/stock-levels/settings?kind=${kind}${item ? `&item=${item}` : ''}`
  );

// levels: [{ name, colour, stockDays, alert, branches: [] (all) }] | null (back to the levels for
// all / the standard ones)
export const saveStockLevelSettingsService = ({ kind, item = null, levels }) =>
  send('PUT', '/reports/inventory/stock-levels/settings', {
    kind,
    item,
    levels,
  });

// the dashboard card: items in an alerting level now, at the branches this user can see
export const fetchStockAlertsService = () =>
  send('GET', '/reports/inventory/stock-alerts');

// the dashboard card: batches with stock that are expired or expire within `days` (default 7)
// -> [{ _id, batchNumber, material: { _id, name, unit }, branch: { _id, name }, balance,
//      expiryDate, daysLeft }]
export const fetchExpiringBatchesService = (days) =>
  send('GET', `/reports/inventory/expiring${days ? `?days=${days}` : ''}`);

// Material Conversions: what was made in the period, the ingredients used against the recipe, and
// the waste. materialIds: [] = all prepared materials; status: null | 'approved' | 'pending' | 'rejected'
export const fetchConversionsReportService = ({
  from,
  to,
  branchIds = [],
  materialIds = [],
  status = null,
}) =>
  post('/reports/inventory/conversions', {
    from,
    to,
    ...(branchIds.length ? { branchIds } : {}),
    ...(materialIds.length ? { materialIds } : {}),
    ...(status ? { status } : {}),
  });

// one item at one branch (drill-in from Material Stock Levels): its batches, use per day,
// conversions (materials) or what it is made of (products). kind: 'material' | 'product'
export const fetchStockItemDetailService = ({ kind, item, branch, from, to }) =>
  post('/reports/inventory/stock-levels/item', {
    kind,
    item,
    branch,
    from,
    to,
  });

// one conversion in full (drill-in from Material Conversions), with canReview
export const fetchConversionDetailService = (id) =>
  send('GET', `/reports/inventory/conversions/${id}`);

// Waste and Losses: waste entries and production waste in the period. reasons: [] = all
// ('production', 'expired', 'spoiled', 'damaged', 'theft', 'other'); status: null | 'approved' |
// 'pending' | 'rejected'
export const fetchWasteReportService = ({
  from,
  to,
  branchIds = [],
  reasons = [],
  status = null,
}) =>
  post('/reports/inventory/waste', {
    from,
    to,
    ...(branchIds.length ? { branchIds } : {}),
    ...(reasons.length ? { reasons } : {}),
    ...(status ? { status } : {}),
  });

// one waste entry in full (drill-in), with canReview
export const fetchWasteDetailService = (id) =>
  send('GET', `/reports/inventory/waste/${id}`);

// Stock Reconciliation: what the stock takes posted in the period found, and the count schedule
export const fetchStockReconciliationReportService = ({
  from,
  to,
  branchIds = [],
}) =>
  post('/reports/inventory/stock-reconciliation', {
    from,
    to,
    ...(branchIds.length ? { branchIds } : {}),
  });

// Stock Movements: per material and branch, opening, in, out, closing, usage and variance
// type: 'raw' | 'prepared'
export const fetchStockMovementsReportService = ({
  from,
  to,
  branchIds = [],
  type = 'raw',
}) =>
  post('/reports/inventory/stock-movements', {
    from,
    to,
    type,
    ...(branchIds.length ? { branchIds } : {}),
  });

// Profit reports > Gross Profit (every plan): sales less the cost of what they took from the stock,
// by product, category, branch and over time. taxBasis / discounts: the sales it is on
// -> { totals, products, categories, branches, trend: { granularity, buckets }, basis, currency,
//      filters } (controllers/profitReportController.js)
export const fetchGrossProfitReportService = ({
  from,
  to,
  branchIds = [],
  taxBasis = 'net',
  discounts = 'exclude',
  shifts = null, // the Shift filter (Pro): shift ids
}) =>
  post('/reports/profit/gross', {
    from,
    to,
    basis: { tax: taxBasis, discounts },
    ...(branchIds.length ? { branchIds } : {}),
    ...(shifts?.length ? { shifts } : {}),
  });

// Profit reports > Profit Bridge (Plus): sales -> cost of sales by recipe -> waste -> shrinkage ->
// production losses -> the gross profit left. taxBasis / discounts: the sales it is on
// -> { totals, steps, branches, waste, shrinkage, production, basis, currency, filters }
//    (controllers/profitReportController.js)
export const fetchProfitBridgeReportService = ({
  from,
  to,
  branchIds = [],
  taxBasis = 'net',
  discounts = 'exclude',
  shifts = null, // the Shift filter (Pro): shift ids
}) =>
  post('/reports/profit/bridge', {
    from,
    to,
    basis: { tax: taxBasis, discounts },
    ...(branchIds.length ? { branchIds } : {}),
    ...(shifts?.length ? { shifts } : {}),
  });

// Profit reports > Menu Engineering (Premium: profit_insights): each product's margin against how
// much it sells, as stars / workhorses / puzzles / dogs. group: 'category' | 'all'
// -> { group, groups, products, unclassified, materials, totals, classes, basis, shiftFilter,
//      currency, filters } (controllers/menuEngineeringController.js)
export const fetchMenuEngineeringReportService = ({
  from,
  to,
  branchIds = [],
  taxBasis = 'net',
  discounts = 'exclude',
  shifts = null,
  group = 'category',
}) =>
  post('/reports/profit/menu-engineering', {
    from,
    to,
    group,
    basis: { tax: taxBasis, discounts },
    ...(branchIds.length ? { branchIds } : {}),
    ...(shifts?.length ? { shifts } : {}),
  });

// the Menu Engineering Playground: a product's recipe, price and tax at a branch, and its
// materials' batches and costs -> { branch, product, price, materials, currency }
export const fetchMenuEngineeringPlaygroundService = ({ product, branchId }) =>
  post('/reports/profit/menu-engineering/playground', { product, branchId });

// Profit reports > Price-change impact: supplier cost, tax and price changes in the period, each
// worth so much a month at the last 28 days' sales -> { events, totals, kinds, rate, includesTax,
// currency, filters } (controllers/priceChangeController.js)
export const fetchPriceChangeReportService = ({ from, to, branchIds = [] }) =>
  post('/reports/profit/price-changes', {
    from,
    to,
    ...(branchIds.length ? { branchIds } : {}),
  });

// the real figures of `products` in the `days` before and after a change at `at`
// -> { before, after, days, products: [{ _id, name, before, after }] }
export const fetchPriceChangeCompareService = ({
  at,
  products,
  branchIds = [],
  days = 28,
}) =>
  post('/reports/profit/price-changes/compare', {
    at,
    products,
    days,
    ...(branchIds.length ? { branchIds } : {}),
  });

// Profit reports > Margin forecast: next month's sales and gross profit from the last 8 weeks'
// sales and the latest batch costs -> { month, history, totals, recent, weeks, products, accuracy,
// basis, currency, filters } (controllers/marginForecastController.js)
export const fetchMarginForecastService = ({
  branchIds = [],
  taxBasis = 'net',
  discounts = 'exclude',
}) =>
  post('/reports/profit/forecast', {
    basis: { tax: taxBasis, discounts },
    ...(branchIds.length ? { branchIds } : {}),
  });

// Profit reports > Product comparison: each product's profit and rank in the period and the one
// compared, and what the ranking (mix) and each product's own margin (rate) did to the margin
// -> { range, compare, products, totals, basis, currency, filters }
// (controllers/productComparisonController.js)
export const fetchProductComparisonService = ({
  from,
  to,
  compare,
  branchIds = [],
  taxBasis = 'net',
  discounts = 'exclude',
}) =>
  post('/reports/profit/product-comparison', {
    from,
    to,
    compare,
    basis: { tax: taxBasis, discounts },
    ...(branchIds.length ? { branchIds } : {}),
  });

// Dashboard: sales and gross profit so far (today, this week, this month, this year) against the
// same stretch of an earlier period (against 'previous' | 'lastYear'; Pro: report_compare)
// -> { period, against, unit, compareLocked, now, before, change, currency, filters }
// (controllers/profitSnapshotController.js)
export const fetchProfitSnapshotService = ({ period, against }) =>
  post('/reports/profit/gross/snapshot', { period, against });

// Dashboard (Premium): supplier cost and tax rises of the last 14 days worth noticing, worst first
// -> { days, events, more, total, monthlySales, currency } (controllers/priceChangeController.js)
export const fetchCostAlertsService = () =>
  post('/reports/profit/price-changes/alerts', {});

// Dashboard (Premium): this month so far and the forecast for the rest
// -> { month, soFar, rest, expected, lastMonth, change, spread, currency }
// (controllers/marginForecastController.js)
export const fetchMonthOutlookService = () =>
  post('/reports/profit/forecast/month', {});

// Profit reports > Rewards and discounts: what cash rewards and free items cost (free items at
// their stock cost), the margin with and without them, and who came back
// -> { totals, promos, branches, sellers, loyalty, trend, currency, filters }
// (controllers/rewardsProfitController.js)
export const fetchRewardsProfitService = ({ from, to, branchIds = [] }) =>
  post('/reports/profit/rewards', {
    from,
    to,
    ...(branchIds.length ? { branchIds } : {}),
  });

// Profit reports > Pricing check: products below their target margin, the shelf price that would
// make it, and what it is worth a month. targets: { margin, rounding, categories: [{ category,
// margin }] } to try before saving (null: the saved ones)
// -> { rows, totals, targets, roundings, categories, includesTax, rate, currency, filters, canSave }
// (controllers/pricingCheckController.js)
export const fetchPricingCheckService = ({ branchIds = [], targets = null }) =>
  post('/reports/profit/pricing-check', {
    ...(branchIds.length ? { branchIds } : {}),
    ...(targets ? { targets } : {}),
  });

// save the target margins (admins with Reports access) -> { targets }
export const savePricingTargetsService = (targets) =>
  send('PUT', '/reports/profit/pricing-check/targets', targets);

// Profit reports > Packaging: packaging planned (recipes x sales) against used (the stock)
// taxBasis 'net' | 'gross', discounts 'exclude' | 'include': the sales the gross profit is on
export const fetchPackagingReportService = ({
  from,
  to,
  branchIds = [],
  taxBasis = 'net',
  discounts = 'exclude',
}) =>
  post('/reports/profit/packaging', {
    from,
    to,
    basis: { tax: taxBasis, discounts },
    ...(branchIds.length ? { branchIds } : {}),
  });

// Item Sales Breakdown: the items (materials) the period's sales took from the stock, added up
// (prepared materials as one item). No comparison or tax basis: quantities and their cost.
// -> { items: [{ material: { _id, name, unit, type, category }, sold, rewards, total, cost,
//      sales }], totals: { items, cost, sales, withoutBreakdown }, exclude, currency, filters }
export const fetchItemSalesReportService = ({ from, to, branchIds, exclude }) =>
  post('/reports/sales/items', toBody({ from, to, branchIds, exclude }));

// Sales Details: each product sold, with the choices made at the till added up by component
// -> { products: [{ product: { _id, name, category }, units, revenue, sales, groups: [{ name,
//      optional, choices: [{ material, units, share, extra }], none }] }], totals, currency, filters }
export const fetchSalesDetailsReportService = ({
  from,
  to,
  branchIds,
  exclude,
}) => post('/reports/sales/details', toBody({ from, to, branchIds, exclude }));

/* ---------------- shifts (Pro: 'shifts') ---------------- */

// the shifts the Shift filter offers: open at some time in the period at the branches
// -> [{ _id, number, name, branch: { _id, name }, status, openedAt, closedAt }]
export const fetchShiftOptionsService = ({ from, to, branchIds = [] }) =>
  post('/reports/sales/shifts/options', toBody({ from, to, branchIds }));

// Sales by Shift: the shifts opened in the period, with all their sales
// -> { shifts: [{ _id, number, name, branch, status, openedAt, closedAt, hours, openedBy, closedBy,
//      staff, sales, transactions, average, unpaid, methods, share, sellers }], totals, methods,
//      basis, currency, filters, truncated }
export const fetchSalesByShiftReportService = ({
  from,
  to,
  branchIds,
  taxBasis,
  discounts,
}) =>
  post(
    '/reports/sales/shifts',
    toBody({ from, to, branchIds, taxBasis, discounts })
  );

// Shift Variances: what the counts of the shifts closed in the period found
// -> { totals, shifts, byMaterial, byStaff, currency, filters, truncated }
export const fetchShiftVariancesReportService = ({ from, to, branchIds }) =>
  post('/reports/inventory/shift-variances', toBody({ from, to, branchIds }));

// Profit reports > Net profit (Pro): gross profit less the expenses, step by step (EBITDA, EBIT),
// break-even, by branch, by category, the trend; compare: { from, to } | null
// -> { range, totals, branches, categories, trend, breakEven, expenseCount, compare, change,
//      currency, filters } (controllers/netProfitController.js)
export const fetchNetProfitService = ({ from, to, branchIds = [], compare }) =>
  post('/reports/profit/net', {
    from,
    to,
    ...(branchIds.length ? { branchIds } : {}),
    ...(compare ? { compare } : {}),
  });

// Operations reports > Speed of service (Plus): how long customers were served (first item to
// paid, less time parked), against each branch's target; seller: a user id or null
// -> { range, previousRange, totals, previous, change, notMeasured, salesInPeriod, targets,
//      sellers, seller, bySeller, byHour, byWeekday, byBasket, slowest, timezone, filters }
// (controllers/operationalReportController.js)
export const fetchSpeedOfServiceService = ({ seller, ...filters }) =>
  post('/reports/operations/speed', {
    ...toBody(filters),
    ...(seller ? { seller } : {}),
  });

// save each branch's target in minutes: [{ branch, minutes }] (managers: their branches only)
export const saveSpeedTargetsService = (targets) =>
  send('PUT', '/reports/operations/speed/targets', { targets });

// Operations reports > Pending orders (Plus): orders parked at the till and what became of them
// (from the till's log); seller: a user id or null
// -> { range, totals, outcomes, parkedFor, bySeller, byHour, byBranch, speed, lost, sellers,
//      seller, logSince, timezone, currency, filters } (controllers/operationalReportController.js)
export const fetchPendingOrdersService = ({ seller, ...filters }) =>
  post('/reports/operations/pending', {
    ...toBody(filters),
    ...(seller ? { seller } : {}),
  });

// Operations reports > Voids (Pro): what was taken off orders at the till before payment (from
// the till's log); seller: a user id or null
// -> { range, totals, byKind, bySeller, byProduct, byHour, byBranch, recent, sellers, seller,
//      logSince, timezone, currency, filters } (controllers/operationalReportController.js)
export const fetchVoidsService = ({ seller, ...filters }) =>
  post('/reports/operations/voids', {
    ...toBody(filters),
    ...(seller ? { seller } : {}),
  });

// Operations reports > Staffing by hour (Plus): cashiers selling each hour against what the hour
// needed; days: 'all' | 'weekdays' | 'weekends' (at most 92 days)
// -> { range, days, dayCount, weekdays, totals, hours, cells, shortest, targets, busyShare,
//      maxDays, timezone, filters } (controllers/operationalReportController.js)
export const fetchStaffingService = ({ days, ...filters }) =>
  post('/reports/operations/staffing', {
    ...toBody(filters),
    ...(days && days !== 'all' ? { days } : {}),
  });

// Operations reports > Product projection (Pro: 'production_planning'): a branch's coming days
// from the same weekday of the last 8 weeks, with booked orders, what to make and what is short.
// branch: one id (none: the viewer's first branch); start 'YYYY-MM-DD' (today to 14 days ahead);
// days: 1 | 3 | 7
// -> { branch, dates, days: [{ date, label, scale, products, totals, make, raw, plan }],
//      periodTotals, accuracy, historyFrom, today, maxAhead, timezone, currency, filters }
//    (controllers/productionPlanController.js)
export const fetchProjectionService = ({ branch, start, days }) =>
  post('/reports/operations/projection', {
    ...(branch ? { branch } : {}),
    ...(start ? { start } : {}),
    days,
  });

// save the manager's changes: { branch, dates, scale?, overrides?: { [date]: [{ product, units,
// note }] } } (a day's list replaces its earlier one)
export const saveProjectionService = (body) =>
  send('PUT', '/reports/operations/projection/plan', body);

// publish the days as they stand for production staff: { branch, dates }
export const publishProjectionService = (body) =>
  send('POST', '/reports/operations/projection/publish', body);

// Staff reports > Cashier scorecard (Pro: 'staff_reports'): each cashier at each branch against the
// branch median, with an overall score (50 = the median) and flags. At most 92 days.
// -> { range, basis, rows, medians, metrics, summary, minOrders, minPeers, cashFlag,
//      canEditCashFlag, maxDays, timezone, currency, filters } (controllers/staffReportController.js)
export const fetchCashierScorecardService = (filters) =>
  post('/reports/staff/cashiers', toBody(filters));

// one cashier in full: { rows, weeks, grid, voids, lost, cash, metrics, cashFlag, ... }
export const fetchCashierDetailService = ({ seller, ...filters }) =>
  post('/reports/staff/cashiers/detail', { ...toBody(filters), seller });

// Staff reports > Production scorecard: everyone who recorded production, against the branch
// median (else every branch, else their own period before). At most 92 days.
// -> { rows, medians, team, previous, metrics, summary, minBatches, expiredFlag, ... }
// (controllers/productionScorecardController.js)
export const fetchProductionScorecardService = (filters) =>
  post('/reports/staff/production', toBody(filters));

// one production person in full: { rows, weeks, batches, expired, corrections, waste, ... }
export const fetchProductionDetailService = ({ maker, ...filters }) =>
  post('/reports/staff/production/detail', { ...toBody(filters), maker });

// Staff reports > Customer registrations: who brings in customers who come back (ranked), and a
// watch list of patterns to check. -> { rows, weeks, watch, summary, returnDays, ... }
// (controllers/customerStaffReportController.js)
export const fetchCustomerRegistrationsService = (filters) =>
  post('/reports/staff/customers', toBody(filters));

// the staff reports' settings (admins): { cashFlag?, minOrders?, weights?: { figure: 0-100 } | null,
// production?: { weights?, minBatches?, expiredFlag? }, customers?: { returnDays?, sameDay?, oneCashierMin?, oneCashierShare?, neverMin? } }
// (weights null: back to the defaults)
export const saveStaffSettingsService = (settings) =>
  send('PUT', '/reports/staff/settings', settings);

// the dashboard's "Staff with something to talk about" card: the cashiers flagged over the last 30
// days, worked out ahead on the server (never waits for the scorecard)
// -> { status: 'ready' | 'pending', computedAt, stale, from, to, cashiers, branches, flagged: [{ key,
//      seller, name, branch, branchName, score, flags }] }
export const fetchStaffFlagsService = () => post('/reports/staff/flags', {});

// Online Store Reports > Online sales: orders paid in the customer app in the period (by when
// paid), money as Paystack settled it, status now, by branch, day, product and pick-up hour, and
// disputes. -> { summary, byBranch, byDay, products, pickupHours, orders, ... }
// (controllers/onlineStoreReportController.js)
export const fetchOnlineSalesService = (filters) =>
  post('/reports/online/orders', toBody(filters));

// Online Store Reports > Customer problems: problems customers reported to SmartCo customer care
// about online orders in the period (by when reported), where each stands, SmartCo's reply once
// closed. Never the customer's words. -> { summary, byBranch, rows, shownAll, ... }
export const fetchCustomerProblemsService = (filters) =>
  post('/reports/online/problems', toBody(filters));
