'use client';
import React from 'react';
import { ymd } from '@/components/account/admin/reports/reportFormat';

/*
  From / to days (YYYY-MM-DD) with quick picks, for lists that would otherwise grow without end
  (e.g. what staff recorded). Start it at today: todayRange().
    value: { from, to }; onChange(next)
*/
export const todayRange = () => {
  const today = ymd(new Date());
  return { from: today, to: today };
};
const daysAgo = (n) => ymd(new Date(Date.now() - n * 864e5));
const field =
  'h-9 rounded-md border border-gray-border px-2 text-sm bg-white text-text-black';

const DayFilter = ({ value, onChange, dark = false }) => {
  const today = ymd(new Date());
  const picks = [
    ['Today', 0],
    ['7 days', 6],
    ['30 days', 29],
  ];
  return (
    <div className="flex flex-wrap items-end gap-2 text-sm">
      <label className="flex flex-col gap-1">
        <span className={`text-xs ${dark ? 'opacity-80' : 'text-text-gray'}`}>
          From
        </span>
        <input
          type="date"
          value={value.from}
          max={value.to || today}
          onChange={(e) =>
            e.target.value && onChange({ ...value, from: e.target.value })
          }
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={`text-xs ${dark ? 'opacity-80' : 'text-text-gray'}`}>
          To
        </span>
        <input
          type="date"
          value={value.to}
          min={value.from}
          max={today}
          onChange={(e) =>
            e.target.value && onChange({ ...value, to: e.target.value })
          }
          className={field}
        />
      </label>
      <div className="flex gap-1">
        {picks.map(([label, n]) => {
          const on = value.from === daysAgo(n) && value.to === today;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={on}
              onClick={() => onChange({ from: daysAgo(n), to: today })}
              className={`h-9 px-3 rounded-md border text-xs ${on ? 'bg-brand-blue text-white border-brand-blue' : 'border-gray-border bg-white text-text-black'}`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default DayFilter;
