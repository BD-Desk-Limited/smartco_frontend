import React from 'react';
import { FaArrowDown, FaArrowRight, FaArrowUp } from 'react-icons/fa';
import { formatChange } from '../../../reportFormat';
import { dayLabel, isWeekend } from './dailyFormat';

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';

const pctChange = (a, b) =>
  b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null;

const Change = ({ value }) => {
  if (value === null) return <span className="text-text-gray">-</span>;
  const Icon = value > 0 ? FaArrowUp : value < 0 ? FaArrowDown : FaArrowRight;
  const color =
    value > 0 ? 'text-green-700' : value < 0 ? 'text-error' : 'text-text-gray';
  return (
    <span className={`inline-flex items-center gap-1 ${color}`}>
      {formatChange(value)} <Icon className="text-[10px]" />
    </span>
  );
};

/*
  Without compare: Day, Sales, Transactions, Avg spent (all three), with a totals row.
  Comparing: for the chosen metric, Day, period 1, period 2, Difference, Change.
  rows: [{ date, sales, transactions, average, compare: { date, ... } | null }]
*/
const DailySalesTable = ({
  rows,
  totals,
  compareTotals,
  metric,
  money,
  comparing,
  periodName,
  compareName,
}) => {
  const fmt = (key, v) =>
    key === 'transactions' ? Number(v || 0).toLocaleString('en') : money(v);

  if (!comparing) {
    return (
      <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-shadow10 z-10">
            <tr>
              <th className={`${th} text-left`}>Day</th>
              <th className={`${th} text-right`}>Sales</th>
              <th className={`${th} text-right`}>Transactions</th>
              <th className={`${th} text-right`}>Avg spent</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.date}
                className={`border-t border-gray-border ${r.transactions ? '' : 'text-text-gray'}`}
              >
                <td className={td}>
                  {dayLabel(r.date, { weekday: true })}
                  {isWeekend(r.date) && (
                    <span className="ml-1 text-[10px] text-brand-blue">
                      weekend
                    </span>
                  )}
                </td>
                <td className={`${td} text-right font-medium`}>
                  {money(r.sales)}
                </td>
                <td className={`${td} text-right`}>
                  {Number(r.transactions).toLocaleString('en')}
                </td>
                <td className={`${td} text-right`}>
                  {r.transactions ? money(r.average) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-white">
            <tr className="border-t-2 border-gray-border font-semibold">
              <td className={td}>Total · {rows.length} days</td>
              <td className={`${td} text-right`}>{money(totals.sales)}</td>
              <td className={`${td} text-right`}>
                {Number(totals.transactions).toLocaleString('en')}
              </td>
              <td className={`${td} text-right`}>{money(totals.average)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  const total = metric.key === 'average' ? totals.average : totals[metric.key];
  const compareTotal =
    metric.key === 'average'
      ? compareTotals.average
      : compareTotals[metric.key];
  return (
    <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-gray-shadow10 z-10">
          <tr>
            <th className={`${th} text-left`}>Day</th>
            <th className={`${th} text-right`}>
              {metric.label} · <span className="normal-case">{periodName}</span>
            </th>
            <th className={`${th} text-right`}>
              {metric.label} ·{' '}
              <span className="normal-case">{compareName}</span>
            </th>
            <th className={`${th} text-right`}>Difference</th>
            <th className={`${th} text-right`}>Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const a = r[metric.key];
            const b = r.compare ? r.compare[metric.key] : null;
            return (
              <tr key={i} className="border-t border-gray-border">
                <td className={td}>
                  <span className="block">
                    {r.date ? dayLabel(r.date, { weekday: true }) : '-'}
                  </span>
                  <span className="block text-xs text-text-gray">
                    vs{' '}
                    {r.compare
                      ? dayLabel(r.compare.date, { weekday: true, year: true })
                      : 'no day'}
                  </span>
                </td>
                <td className={`${td} text-right font-medium`}>
                  {r.date ? fmt(metric.key, a) : '-'}
                </td>
                <td className={`${td} text-right`}>
                  {b === null ? '-' : fmt(metric.key, b)}
                </td>
                <td className={`${td} text-right`}>
                  {r.date && b !== null
                    ? `${a - b >= 0 ? '+' : '-'}${fmt(metric.key, Math.abs(a - b))}`
                    : '-'}
                </td>
                <td className={`${td} text-right`}>
                  <Change
                    value={r.date && b !== null ? pctChange(a, b) : null}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="sticky bottom-0 bg-white">
          <tr className="border-t-2 border-gray-border font-semibold">
            <td className={td}>
              {metric.key === 'average' ? 'Whole period' : 'Total'}
            </td>
            <td className={`${td} text-right`}>{fmt(metric.key, total)}</td>
            <td className={`${td} text-right`}>
              {fmt(metric.key, compareTotal)}
            </td>
            <td className={`${td} text-right`}>
              {`${total - compareTotal >= 0 ? '+' : '-'}${fmt(metric.key, Math.abs(total - compareTotal))}`}
            </td>
            <td className={`${td} text-right`}>
              <Change value={pctChange(total, compareTotal)} />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default DailySalesTable;
