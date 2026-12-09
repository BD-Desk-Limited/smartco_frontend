import React from 'react';
import { FaArrowDown, FaArrowRight, FaArrowUp } from 'react-icons/fa';
import { formatChange } from '../../../reportFormat';
import { monthLabel } from './monthFormat';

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

// "partial" beside a month the period covers only part of
const Partial = ({ month }) =>
  month?.partial ? (
    <span
      className="ml-1 rounded bg-amber-100 px-1 text-[10px] text-amber-800"
      title={`Only ${month.days} day${month.days === 1 ? '' : 's'} of this month are in the period`}
    >
      partial · {month.days}d
    </span>
  ) : null;

/*
  Without compare: Month, Sales, Transactions, Avg spent, Trading days, Per trading day, with totals.
  Comparing, for the chosen metric: Month, period 1, period 2, Difference, Change (month 1 with
  month 1). rows: [{ date, sales, ..., compare: { date, ... } | null }]
*/
const MonthlySalesTable = ({
  rows,
  totals,
  compareTotals,
  metric,
  money,
  comparing,
  periodName,
  compareName,
}) => {
  const count = (v) => Number(v || 0).toLocaleString('en');
  const fmt = (v) => (metric.money ? money(v) : count(v));

  if (!comparing) {
    return (
      <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-shadow10 z-10">
            <tr>
              <th className={`${th} text-left`}>Month</th>
              <th className={`${th} text-right`}>Sales</th>
              <th className={`${th} text-right`}>Transactions</th>
              <th className={`${th} text-right`}>Avg spent</th>
              <th className={`${th} text-right`}>Trading days</th>
              <th className={`${th} text-right`}>Per trading day</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.date}
                className={`border-t border-gray-border ${r.transactions ? '' : 'text-text-gray'}`}
              >
                <td className={td}>
                  {monthLabel(r.date)}
                  <Partial month={r} />
                </td>
                <td className={`${td} text-right font-medium`}>
                  {money(r.sales)}
                </td>
                <td className={`${td} text-right`}>{count(r.transactions)}</td>
                <td className={`${td} text-right`}>
                  {r.transactions ? money(r.average) : '-'}
                </td>
                <td className={`${td} text-right`}>
                  {r.tradingDays} / {r.days}
                </td>
                <td className={`${td} text-right`}>
                  {r.tradingDays ? money(r.perTradingDay) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-white">
            <tr className="border-t-2 border-gray-border font-semibold">
              <td className={td}>Total · {rows.length} months</td>
              <td className={`${td} text-right`}>{money(totals.sales)}</td>
              <td className={`${td} text-right`}>
                {count(totals.transactions)}
              </td>
              <td className={`${td} text-right`}>{money(totals.average)}</td>
              <td className={`${td} text-right`}>{totals.tradingDays}</td>
              <td className={`${td} text-right`}>
                {money(totals.perTradingDay)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  const total = totals[metric.key];
  const compareTotal = compareTotals[metric.key];
  return (
    <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-gray-shadow10 z-10">
          <tr>
            <th className={`${th} text-left`}>Month</th>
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
            const a = r.date ? r[metric.key] : null;
            const b = r.compare ? r.compare[metric.key] : null;
            return (
              <tr key={i} className="border-t border-gray-border">
                <td className={td}>
                  <span className="block">
                    {r.date ? monthLabel(r.date) : '-'}
                    <Partial month={r.date ? r : null} />
                  </span>
                  <span className="block text-xs text-text-gray">
                    vs {r.compare ? monthLabel(r.compare.date) : 'no month'}
                    <Partial month={r.compare} />
                  </span>
                </td>
                <td className={`${td} text-right font-medium`}>
                  {a === null ? '-' : fmt(a)}
                </td>
                <td className={`${td} text-right`}>
                  {b === null ? '-' : fmt(b)}
                </td>
                <td className={`${td} text-right`}>
                  {a !== null && b !== null
                    ? `${a - b >= 0 ? '+' : '-'}${fmt(Math.abs(a - b))}`
                    : '-'}
                </td>
                <td className={`${td} text-right`}>
                  <Change
                    value={a !== null && b !== null ? pctChange(a, b) : null}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="sticky bottom-0 bg-white">
          <tr className="border-t-2 border-gray-border font-semibold">
            <td className={td}>
              {metric.key === 'average' || metric.key === 'perTradingDay'
                ? 'Whole period'
                : 'Total'}
            </td>
            <td className={`${td} text-right`}>{fmt(total)}</td>
            <td className={`${td} text-right`}>{fmt(compareTotal)}</td>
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

export default MonthlySalesTable;
