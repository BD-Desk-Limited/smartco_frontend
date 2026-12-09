// Month labels and helpers for the Sales by Month tab. Months are 'YYYY-MM' keys.

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

// '2026-03' -> 'Mar 2026'
export const monthLabel = (key) => {
  if (!key) return '';
  const [y, m] = String(key).split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};

// months touched by a period ('YYYY-MM-DD' ends), both ends included
export const monthsBetween = (from, to) => {
  const [fy, fm] = from.split('-').map(Number);
  const [ty, tm] = to.split('-').map(Number);
  return (ty - fy) * 12 + (tm - fm) + 1;
};

// the last `count` months of a period ending on `to`, from the 1st of the first one
export const lastMonths = (to, count) => {
  const [y, m] = to.split('-').map(Number);
  const start = new Date(y, m - 1 - (count - 1), 1);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    from: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-01`,
    to,
  };
};
