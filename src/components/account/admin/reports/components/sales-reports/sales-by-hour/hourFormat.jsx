// Hour labels and helpers for the Sales by Hour tab. Hours are 0-23 in the report timezone.

const pad = (n) => String(n).padStart(2, '0');
const twelve = (h) => {
  const hour = h % 24;
  const n = hour % 12 === 0 ? 12 : hour % 12;
  return `${n}${hour < 12 ? 'am' : 'pm'}`;
};

// 13 -> '1pm - 2pm'
export const hourName = (h) => `${twelve(h)} - ${twelve(h + 1)}`;
// 13 -> '13:00 - 14:00'
export const hourClock = (h) => `${pad(h)}:00 - ${pad((h + 1) % 24)}:00`;
// 13 -> '1pm' (chart axis)
export const hourTick = (h) => twelve(h);

export const METRICS = [
  { key: 'sales', label: 'Revenue', money: true },
  { key: 'transactions', label: 'Transactions', money: false },
];

/*
  The hours to show: from the first to the last hour with a sale in either period, so the chart and
  table skip the closed night hours but keep quiet hours in the middle. All 24 when nothing sold.
*/
export const shownHours = (hours, compareHours) => {
  const busy = [...(hours || []), ...(compareHours || [])]
    .filter((h) => h.transactions > 0)
    .map((h) => h.hour);
  if (!busy.length) return { first: 0, last: 23 };
  return { first: Math.min(...busy), last: Math.max(...busy) };
};

// the top `count` hours by a metric (only hours with sales), best first, with their rank
export const peakHours = (hours, key, count = 5) =>
  [...(hours || [])]
    .filter((h) => h[key] > 0)
    .sort((a, b) => b[key] - a[key] || a.hour - b.hour)
    .slice(0, count)
    .map((h, i) => ({ ...h, rank: i + 1 }));

export const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

export const shareOf = (part, whole) =>
  whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;
