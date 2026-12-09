// Shelf life of prepared materials, kept in minutes (material.shelfLifeMinutes).

export const SHELF_LIFE_UNITS = [
  { value: 'minutes', label: 'minutes', minutes: 1 },
  { value: 'hours', label: 'hours', minutes: 60 },
  { value: 'days', label: 'days', minutes: 24 * 60 },
];

// the largest unit the minutes are a whole number of (90 -> minutes, 120 -> hours, 2880 -> days)
export const bestShelfLifeUnit = (minutes) =>
  [...SHELF_LIFE_UNITS]
    .reverse()
    .find((u) => minutes > 0 && minutes % u.minutes === 0) ||
  SHELF_LIFE_UNITS[1];

// 45 -> '45 minutes', 240 -> '4 hours', 1800 -> '1 day 6 hours', null -> ''
export const formatShelfLife = (minutes) => {
  const total = Math.round(Number(minutes) || 0);
  if (!(total > 0)) return '';
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  const part = (n, word) => (n ? `${n} ${word}${n === 1 ? '' : 's'}` : null);
  return [part(days, 'day'), part(hours, 'hour'), part(mins, 'minute')]
    .filter(Boolean)
    .join(' ');
};
