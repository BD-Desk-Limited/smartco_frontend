'use client';

// Reports page (admin, Reports access). One function per report tab.
const API = process.env.NEXT_PUBLIC_API_URL;

const post = async (path, body) => {
  try {
    const response = await fetch(`${API}${path}`, {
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
//            exclude: null | { aboveAmount, scheduledOrders },
//            taxBasis: 'gross' | 'net', discounts: 'include' | 'exclude' }, dates 'YYYY-MM-DD'
// (taxBasis / discounts: which figure each sale counts for, see the reports' Gross/Net and discount
// switches; the server defaults to gross, discounts included)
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
  ...(exclude ? { exclude } : {}),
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
