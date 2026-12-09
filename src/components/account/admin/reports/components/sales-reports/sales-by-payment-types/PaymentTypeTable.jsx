import React from 'react';
import { FaArrowDown, FaArrowRight, FaArrowUp } from 'react-icons/fa';
import { bucketLabel, formatChange } from '../../../reportFormat';
import { dayLabel } from '../daily-sales/dailyFormat';
import { amountOf, formatShare, shareOf } from './paymentTypeFormat';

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

// a day or month key as the row's label
const rowLabel = (key, { year = false } = {}) =>
  key.length === 7 ? bucketLabel(key) : dayLabel(key, { weekday: true, year });

/*
  rows / compareRows: days or months (see groupRows). method: a method key, or 'all'.
  Without compare:
    all       Date, one column per method, Total
    a method  Date, Revenue, % of that day's (month's) sales, Sales it paid towards
  Comparing (row 1 of the period beside row 1 of the comparison, and so on), for the method or for
  all sales: Date, period 1, period 2, Difference, period 1 % of sales, Change.
*/
const PaymentTypeTable = ({
  rows,
  compareRows,
  totals,
  compareTotals,
  methods,
  method,
  money,
  periodName,
  compareName,
}) => {
  const valueOf = (r) =>
    r ? (method === 'all' ? r.sales : amountOf(r, method)) : 0;
  const chosen = methods.find((m) => m.key === method);
  const unit = rows[0]?.date.length === 7 ? 'months' : 'days';

  if (!compareRows) {
    if (method === 'all') {
      return (
        <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-shadow10 z-10">
              <tr>
                <th className={`${th} text-left`}>Date</th>
                {methods.map((m) => (
                  <th key={m.key} className={`${th} text-right`}>
                    <span
                      className="inline-block h-2 w-2 rounded-full mr-1"
                      style={{ backgroundColor: m.color }}
                    />
                    {m.label}
                  </th>
                ))}
                <th className={`${th} text-right`}>Total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.date}
                  className={`border-t border-gray-border ${r.transactions ? '' : 'text-text-gray'}`}
                >
                  <td className={td}>{rowLabel(r.date)}</td>
                  {methods.map((m) => (
                    <td key={m.key} className={`${td} text-right`}>
                      {amountOf(r, m.key) ? money(amountOf(r, m.key)) : '-'}
                    </td>
                  ))}
                  <td className={`${td} text-right font-medium`}>
                    {money(r.sales)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0 bg-white">
              <tr className="border-t-2 border-gray-border font-semibold">
                <td className={td}>
                  Total · {rows.length} {unit}
                </td>
                {methods.map((m) => (
                  <td key={m.key} className={`${td} text-right`}>
                    {money(amountOf(totals, m.key))}
                  </td>
                ))}
                <td className={`${td} text-right`}>{money(totals.sales)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      );
    }

    return (
      <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-shadow10 z-10">
            <tr>
              <th className={`${th} text-left`}>Date</th>
              <th className={`${th} text-right`}>{chosen?.label} revenue</th>
              <th className={`${th} text-right`}>% of total sales</th>
              {method !== 'unpaid' && (
                <th className={`${th} text-right`}>Sales paid</th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.date}
                className={`border-t border-gray-border ${valueOf(r) ? '' : 'text-text-gray'}`}
              >
                <td className={td}>{rowLabel(r.date)}</td>
                <td className={`${td} text-right font-medium`}>
                  {money(valueOf(r))}
                </td>
                <td className={`${td} text-right`}>
                  {formatShare(shareOf(valueOf(r), r.sales))}
                </td>
                {method !== 'unpaid' && (
                  <td className={`${td} text-right`}>
                    {(r.methods[method]?.sales || 0).toLocaleString('en')}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-white">
            <tr className="border-t-2 border-gray-border font-semibold">
              <td className={td}>
                Total · {rows.length} {unit}
              </td>
              <td className={`${td} text-right`}>{money(valueOf(totals))}</td>
              <td className={`${td} text-right`}>
                {formatShare(shareOf(valueOf(totals), totals.sales))}
              </td>
              {method !== 'unpaid' && (
                <td className={`${td} text-right`}>
                  {(totals.methods[method]?.sales || 0).toLocaleString('en')}
                </td>
              )}
            </tr>
          </tfoot>
        </table>
      </div>
    );
  }

  const length = Math.max(rows.length, compareRows.length);
  const label = method === 'all' ? 'Sales' : chosen?.label;
  const total = valueOf(totals);
  const compareTotal = valueOf(compareTotals);
  return (
    <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-gray-shadow10 z-10">
          <tr>
            <th className={`${th} text-left`}>Date</th>
            <th className={`${th} text-right`}>
              {label} · <span className="normal-case">{periodName}</span>
            </th>
            <th className={`${th} text-right`}>
              {label} · <span className="normal-case">{compareName}</span>
            </th>
            <th className={`${th} text-right`}>Difference</th>
            {method !== 'all' && (
              <th className={`${th} text-right`}>
                % of sales · <span className="normal-case">{periodName}</span>
              </th>
            )}
            <th className={`${th} text-right`}>Change</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length }, (_, i) => {
            const r = rows[i];
            const c = compareRows[i];
            const a = r ? valueOf(r) : null;
            const b = c ? valueOf(c) : null;
            return (
              <tr key={i} className="border-t border-gray-border">
                <td className={td}>
                  <span className="block">{r ? rowLabel(r.date) : '-'}</span>
                  <span className="block text-xs text-text-gray">
                    vs {c ? rowLabel(c.date, { year: true }) : 'nothing'}
                  </span>
                </td>
                <td className={`${td} text-right font-medium`}>
                  {a === null ? '-' : money(a)}
                </td>
                <td className={`${td} text-right`}>
                  {b === null ? '-' : money(b)}
                </td>
                <td className={`${td} text-right`}>
                  {a !== null && b !== null
                    ? `${a - b >= 0 ? '+' : '-'}${money(Math.abs(a - b))}`
                    : '-'}
                </td>
                {method !== 'all' && (
                  <td className={`${td} text-right`}>
                    {r ? formatShare(shareOf(a, r.sales)) : '-'}
                  </td>
                )}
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
            <td className={td}>Total</td>
            <td className={`${td} text-right`}>{money(total)}</td>
            <td className={`${td} text-right`}>{money(compareTotal)}</td>
            <td className={`${td} text-right`}>
              {`${total - compareTotal >= 0 ? '+' : '-'}${money(Math.abs(total - compareTotal))}`}
            </td>
            {method !== 'all' && (
              <td className={`${td} text-right`}>
                {formatShare(shareOf(total, totals.sales))}
              </td>
            )}
            <td className={`${td} text-right`}>
              <Change value={pctChange(total, compareTotal)} />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
};

export default PaymentTypeTable;
