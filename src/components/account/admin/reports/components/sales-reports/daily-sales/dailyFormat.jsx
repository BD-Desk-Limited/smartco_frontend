// Day labels for the Daily Sales tab. Dates are 'YYYY-MM-DD' keys in the report timezone, so they
// are read as calendar days (no time zone shift).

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
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const parts = (key) => {
  const [y, m, d] = String(key).split('-').map(Number);
  return { y, m, d, weekday: new Date(y, m - 1, d).getDay() };
};

// '2026-09-01' -> '1 Sep'; { weekday } -> 'Tue 1 Sep'; { year } -> '1 Sep 2026'
export const dayLabel = (key, { weekday = false, year = false } = {}) => {
  if (!key) return '';
  const p = parts(key);
  return `${weekday ? `${WEEKDAYS[p.weekday]} ` : ''}${p.d} ${MONTHS[p.m - 1]}${year ? ` ${p.y}` : ''}`;
};

export const isWeekend = (key) => {
  const w = parts(key).weekday;
  return w === 0 || w === 6;
};

// days in a period, both ends included
export const daysBetween = (from, to) => {
  const a = parts(from);
  const b = parts(to);
  return (
    Math.round(
      (Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86400000
    ) + 1
  );
};

// the last `count` days of a period ending on `to`
export const lastDays = (to, count) => {
  const p = parts(to);
  const start = new Date(p.y, p.m - 1, p.d - (count - 1));
  const pad = (n) => String(n).padStart(2, '0');
  return {
    from: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
    to,
  };
};
