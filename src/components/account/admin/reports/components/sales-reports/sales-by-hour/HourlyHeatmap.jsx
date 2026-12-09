import React, { useMemo, useState } from 'react';
import { hourName, hourTick } from './hourFormat';

const DAYS = [
  { dow: 1, label: 'Mon' },
  { dow: 2, label: 'Tue' },
  { dow: 3, label: 'Wed' },
  { dow: 4, label: 'Thu' },
  { dow: 5, label: 'Fri' },
  { dow: 6, label: 'Sat' },
  { dow: 7, label: 'Sun' },
];
const MODES = [
  { key: 'average', label: 'Average day' },
  { key: 'total', label: 'Total' },
];

// brand green, from pale to full, by how busy a cell is (0 - 1)
const shade = (t) =>
  t <= 0 ? '#F4F6F8' : `rgba(115, 148, 0, ${0.12 + 0.88 * Math.min(t, 1)})`;

/*
  The busiest times: weekdays down the side, hours across, each cell shaded by sales or transactions.
  "Average day" divides a cell by how many of that weekday the period has (an average Friday at
  5pm); "Total" adds them up. Shows every weekday, whatever the days switch above says.
  grid: { cells: [{ dow, hour, sales, transactions }], weekdays: { [dow]: count } }
*/
const HourlyHeatmap = ({ grid, metric, format }) => {
  const [mode, setMode] = useState('average');

  const { values, max, first, last, best } = useMemo(() => {
    const v = {};
    let top = 0;
    let peak = null;
    let lo = 23;
    let hi = 0;
    (grid?.cells || []).forEach((c) => {
      const raw = c[metric.key];
      const n = grid.weekdays?.[c.dow] || 0;
      const value = mode === 'average' ? (n ? raw / n : 0) : raw;
      v[`${c.dow}-${c.hour}`] = value;
      if (c.transactions > 0) {
        lo = Math.min(lo, c.hour);
        hi = Math.max(hi, c.hour);
      }
      if (value > top) {
        top = value;
        peak = c;
      }
    });
    return {
      values: v,
      max: top,
      first: peak ? lo : 8,
      last: peak ? hi : 20,
      best: peak,
    };
  }, [grid, metric.key, mode]);

  const hours = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const dayLabel = (dow) => DAYS.find((d) => d.dow === dow)?.label;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-text-gray">
          {best
            ? `Busiest: ${dayLabel(best.dow)} ${hourName(best.hour)}`
            : 'No sales in this period.'}
        </p>
        <div
          className="flex rounded-lg border border-gray-border p-0.5"
          role="group"
          aria-label="Cell value"
        >
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMode(m.key)}
              aria-pressed={mode === m.key}
              className={`px-3 py-1 rounded-md text-xs ${mode === m.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-0.5 text-[11px] leading-4">
          <thead>
            <tr>
              <th className="w-10" />
              {hours.map((h) => (
                <th
                  key={h}
                  className="font-normal text-text-gray px-0.5 min-w-[40px]"
                >
                  {hourTick(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map((d) => (
              <tr key={d.dow}>
                <th className="text-left font-medium pr-2 text-text-black">
                  {d.label}
                  <span className="block text-[10px] font-normal text-text-gray">
                    ×{grid?.weekdays?.[d.dow] || 0}
                  </span>
                </th>
                {hours.map((h) => {
                  const value = values[`${d.dow}-${h}`] || 0;
                  const t = max ? value / max : 0;
                  return (
                    <td
                      key={h}
                      title={`${d.label} ${hourName(h)}: ${format(value)}${mode === 'average' ? ' on an average day' : ' in total'}`}
                      className="h-9 min-w-[40px] rounded text-center align-middle"
                      style={{
                        backgroundColor: shade(t),
                        color: t > 0.55 ? '#FFFFFF' : '#0E1013',
                      }}
                    >
                      {value > 0 ? format(value, { compact: true }) : ''}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-text-gray">
        ×N: how many of that weekday the period has.{' '}
        {mode === 'average'
          ? 'Each cell is the total divided by that, so weekdays that occur more often do not look busier.'
          : 'Each cell adds up every one of those days.'}{' '}
        Every weekday is shown, whatever the days switch says.
      </p>
    </div>
  );
};

export default HourlyHeatmap;
