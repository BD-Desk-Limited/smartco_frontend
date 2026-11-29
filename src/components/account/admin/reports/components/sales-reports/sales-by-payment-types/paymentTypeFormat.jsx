/*
  Helpers for the Sales by Payment Type tab.

  A "method" here is one of the payment methods (cash, pos, card, bank_transfer, from the server's
  list) or 'unpaid', the part of the sales not paid yet. Each has a colour used on its card, the
  doughnut and the table.
*/

export const UNPAID = 'unpaid';

const COLORS = {
  cash: { color: '#739400', text: '#FFFFFF' },
  pos: { color: '#1FA2C4', text: '#FFFFFF' },
  bank_transfer: { color: '#F2B705', text: '#0E1013' },
  card: { color: '#0B2A7A', text: '#FFFFFF' },
  [UNPAID]: { color: '#9CA3AF', text: '#0E1013' },
};
// methods added later get these, in order
const SPARE = [
  { color: '#EE7D00', text: '#FFFFFF' },
  { color: '#8E44AD', text: '#FFFFFF' },
  { color: '#C0392B', text: '#FFFFFF' },
];

// amount of a method in a period's totals or in one day/month row
export const amountOf = (row, key) =>
  row ? (key === UNPAID ? row.unpaid : row.methods?.[key]?.amount) || 0 : 0;

/*
  The methods the tab shows, in the server's order: those still offered, plus any no longer offered
  that took money in either period, plus 'unpaid' when there is any.
  -> [{ key, label, color, text }]
*/
export const shownMethods = (data) => {
  const used = (key) =>
    amountOf(data.totals, key) > 0 || amountOf(data.compareTotals, key) > 0;
  let spare = 0;
  const list = (data.methods || [])
    .filter((m) => m.offered || used(m.value))
    .map((m) => ({
      key: m.value,
      label: m.label,
      ...(COLORS[m.value] || SPARE[spare++ % SPARE.length]),
    }));
  if (used(UNPAID))
    list.push({ key: UNPAID, label: 'Unpaid', ...COLORS[UNPAID] });
  return list;
};

// days -> months ('YYYY-MM'), adding up every figure
export const groupRows = (days, grouping) => {
  if (!days || grouping === 'day') return days || [];
  const byMonth = new Map();
  days.forEach((d) => {
    const key = d.date.slice(0, 7);
    const row = byMonth.get(key) || {
      date: key,
      sales: 0,
      transactions: 0,
      unpaid: 0,
      methods: {},
    };
    row.sales += d.sales;
    row.transactions += d.transactions;
    row.unpaid += d.unpaid;
    Object.entries(d.methods).forEach(([m, v]) => {
      const t = row.methods[m] || { amount: 0, sales: 0 };
      row.methods[m] = {
        amount: t.amount + v.amount,
        sales: t.sales + v.sales,
      };
    });
    byMonth.set(key, row);
  });
  const round = (n) => Math.round(n * 100) / 100;
  return [...byMonth.values()].map((r) => ({
    ...r,
    sales: round(r.sales),
    unpaid: round(r.unpaid),
    methods: Object.fromEntries(
      Object.entries(r.methods).map(([m, v]) => [
        m,
        { amount: round(v.amount), sales: v.sales },
      ])
    ),
  }));
};

// part as a % of whole, one decimal (null when there is no whole)
export const shareOf = (part, whole) =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;

export const formatShare = (value) =>
  value === null ? '-' : `${value.toLocaleString('en')}%`;
