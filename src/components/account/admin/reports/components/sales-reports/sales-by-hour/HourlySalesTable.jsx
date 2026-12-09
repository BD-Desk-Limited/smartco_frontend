import React from 'react';
import { FaArrowDown, FaArrowRight, FaArrowUp } from 'react-icons/fa';
import { formatChange } from '../../../reportFormat';
import { hourClock, shareOf } from './hourFormat';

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

// running totals of a key down the rows
const running = (rows, key) => {
  let sum = 0;
  return rows.map((r) => {
    sum += r ? r[key] : 0;
    return Math.round(sum * 100) / 100;
  });
};

/*
  Without compare: Hours, Revenue, Transactions, Avg sale, Cumulative revenue, % of total sales.
  Comparing, for the chosen metric (revenue or transactions): Time range, period 1, its running
  total, period 2, its running total, Difference, Change. Hour matched with the same hour.
  rows: [{ hour, sales, transactions, average, compare: { ... } | null }]
*/
const HourlySalesTable = ({
  rows,
  totals,
  compareTotals,
  metric,
  money,
  count,
  periodName,
  compareName,
}) => {
  if (!compareName) {
    const cumulative = running(rows, 'sales');
    return (
      <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-shadow10 z-10">
            <tr>
              <th className={`${th} text-left`}>Hours</th>
              <th className={`${th} text-right`}>Revenue</th>
              <th className={`${th} text-right`}>Transactions</th>
              <th className={`${th} text-right`}>Avg sale</th>
              <th className={`${th} text-right`}>Cumulative revenue</th>
              <th className={`${th} text-right`}>% of total sales</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={r.hour}
                className={`border-t border-gray-border ${r.transactions ? '' : 'text-text-gray'}`}
              >
                <td className={td}>{hourClock(r.hour)}</td>
                <td className={`${td} text-right font-medium`}>
                  {money(r.sales)}
                </td>
                <td className={`${td} text-right`}>{count(r.transactions)}</td>
                <td className={`${td} text-right`}>
                  {r.transactions ? money(r.average) : '-'}
                </td>
                <td className={`${td} text-right`}>{money(cumulative[i])}</td>
                <td className={`${td} text-right`}>
                  {shareOf(r.sales, totals.sales) ?? 0}%
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-white">
            <tr className="border-t-2 border-gray-border font-semibold">
              <td className={td}>Total</td>
              <td className={`${td} text-right`}>{money(totals.sales)}</td>
              <td className={`${td} text-right`}>
                {count(totals.transactions)}
              </td>
              <td className={`${td} text-right`}>{money(totals.average)}</td>
              <td className={`${td} text-right`}>{money(totals.sales)}</td>
              <td className={`${td} text-right`}>
                {totals.sales > 0 ? '100%' : '0%'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  const fmt = (v) => (metric.money ? money(v) : count(v));
  const key = metric.key;
  const mine = running(rows, key);
  const theirs = running(
    rows.map((r) => r.compare),
    key
  );
  const total = totals[key];
  const compareTotal = compareTotals[key];
  return (
    <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-gray-shadow10 z-10">
          <tr>
            <th className={`${th} text-left`}>Time range</th>
            <th className={`${th} text-right`}>
              {metric.label} · <span className="normal-case">{periodName}</span>
            </th>
            <th className={`${th} text-right`}>Cumulative</th>
            <th className={`${th} text-right`}>
              {metric.label} ·{' '}
              <span className="normal-case">{compareName}</span>
            </th>
            <th className={`${th} text-right`}>Cumulative</th>
            <th className={`${th} text-right`}>Difference</th>
            <th className={`${th} text-right`}>Change</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const a = r[key];
            const b = r.compare ? r.compare[key] : 0;
            return (
              <tr key={r.hour} className="border-t border-gray-border">
                <td className={td}>{hourClock(r.hour)}</td>
                <td className={`${td} text-right font-medium`}>{fmt(a)}</td>
                <td className={`${td} text-right text-text-gray`}>
                  {fmt(mine[i])}
                </td>
                <td className={`${td} text-right`}>{fmt(b)}</td>
                <td className={`${td} text-right text-text-gray`}>
                  {fmt(theirs[i])}
                </td>
                <td className={`${td} text-right`}>
                  {`${a - b >= 0 ? '+' : '-'}${fmt(Math.abs(a - b))}`}
                </td>
                <td className={`${td} text-right`}>
                  <Change value={pctChange(a, b)} />
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="sticky bottom-0 bg-white">
          <tr className="border-t-2 border-gray-border font-semibold">
            <td className={td}>Total</td>
            <td className={`${td} text-right`}>{fmt(total)}</td>
            <td className={td} />
            <td className={`${td} text-right`}>{fmt(compareTotal)}</td>
            <td className={td} />
            <td className={`${td} text-right`}>
              {`${total - compareTotal >= 0 ? '+' : '-'}${fmt(Math.abs(total - compareTotal))}`}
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

export default HourlySalesTable;
