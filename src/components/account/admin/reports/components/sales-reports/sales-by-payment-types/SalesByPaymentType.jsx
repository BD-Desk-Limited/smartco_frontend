import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaChartPie, FaTable } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchPaymentTypeSalesReportService } from '@/services/reportServices';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import { daysBetween } from '../daily-sales/dailyFormat';
import PaymentTypeCards from './PaymentTypeCards';
import PaymentTypeDonut from './PaymentTypeDonut';
import PaymentTypeTable from './PaymentTypeTable';
import {
  UNPAID,
  amountOf,
  formatShare,
  groupRows,
  shareOf,
  shownMethods,
} from './paymentTypeFormat';

const GROUPINGS = [
  { key: 'month', label: 'Month' },
  { key: 'day', label: 'Day' },
];
const DAY_ROWS_UP_TO = 62; // longer periods open the table by month

/*
  "Sales by Payment Type" tab: the period's sales (the same ones as Total Sales, at what customers
  paid) split by the payment methods that paid for them. A sale paid by more than one method (a
  deposit by transfer, the balance in cash) counts under each, by the amount each paid; the part not
  paid yet is "Unpaid". No Gross/Net or discount switches: these are amounts actually paid.
  Cards and a doughnut, or a table by day or month for all methods or one. Compare puts another
  period beside it. Gives the page its branch list, insight and export through onLoaded.
*/
const SalesByPaymentType = ({ filters, onLoaded }) => {
  const { from, to, branchIds, compare, exclude = null } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds, compare, exclude });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [view, setView] = useState('chart');
  const [grouping, setGrouping] = useState(
    daysBetween(from, to) > DAY_ROWS_UP_TO ? 'month' : 'day'
  );
  const [method, setMethod] = useState('all');
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchPaymentTypeSalesReportService(JSON.parse(requestKey)).then(
      (response) => {
        if (!current) return;
        if (response.data) setData(response.data);
        setResult({ key, error: response.error || null });
      }
    );
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const money = useCallback(
    (value, opts) => formatMoney(value, data?.currency, opts),
    [data?.currency]
  );

  const shownCompare = data?.compareTotals ? compare : null;
  const periodName = rangeLabel(from, to);
  const compareName = shownCompare
    ? rangeLabel(shownCompare.from, shownCompare.to)
    : null;

  const methods = useMemo(() => (data ? shownMethods(data) : []), [data]);
  // a method chosen before a reload that is no longer shown falls back to all
  const shownMethod = methods.some((m) => m.key === method) ? method : 'all';
  const rows = useMemo(() => groupRows(data?.days, grouping), [data, grouping]);
  const compareRows = useMemo(
    () => (shownCompare ? groupRows(data?.compareDays, grouping) : null),
    [data, grouping, shownCompare]
  );

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const ct = shownCompare ? data.compareTotals : null;
    const paid = methods.filter((m) => m.key !== UNPAID);
    const ranked = [...paid]
      .filter((m) => amountOf(t, m.key) > 0)
      .sort((a, b) => amountOf(t, b.key) - amountOf(t, a.key));
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];

    let insight = `${periodName}: ${money(t.sales)} from ${formatCount(t.transactions)} sale(s).`;
    if (ranked.length) {
      insight += ` Most paid by ${ranked
        .slice(0, 2)
        .map(
          (m) =>
            `${m.label} (${money(amountOf(t, m.key))}, ${formatShare(shareOf(amountOf(t, m.key), t.sales))})`
        )
        .join(', then ')}.`;
    }
    if (t.unpaid > 0) insight += ` ${money(t.unpaid)} not paid yet.`;
    if (ct && data.change) {
      const c = formatChange(data.change.sales);
      if (c) insight += ` Sales ${c} against ${compareName}.`;
      const moves = paid
        .map((m) => ({ m, v: data.change[m.key] }))
        .filter((x) => x.v !== null && x.v !== undefined)
        .sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
      if (moves[0]) {
        insight += ` Biggest move: ${moves[0].m.label} ${formatChange(moves[0].v)}.`;
      }
    }

    const line = (m) => {
      const a = amountOf(t, m.key);
      return {
        'Payment type': m.label,
        Amount: a,
        'Share of sales (%)': shareOf(a, t.sales) ?? 0,
        'Sales paid': m.key === UNPAID ? '' : t.methods[m.key]?.sales || 0,
        ...(ct
          ? {
              [`Amount ${compareName}`]: amountOf(ct, m.key),
              [`Share ${compareName} (%)`]:
                shareOf(amountOf(ct, m.key), ct.sales) ?? 0,
              'Change (%)': data.change?.[m.key] ?? '',
            }
          : {}),
      };
    };
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Sales by Payment Type',
        fileName: `sales-by-payment-type_${from}_${to}`,
        metadata: {
          Report: 'Sales by Payment Type',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          Figures:
            'what customers paid (after discounts, including tax); a sale paid by more than one method counts under each, by the amount each paid',
          Generated: new Date().toLocaleString(),
        },
        data: methods.map(line),
        totals: {
          'Payment type': 'Total sales',
          Amount: t.sales,
          'Share of sales (%)': t.sales > 0 ? 100 : 0,
          'Sales paid': t.transactions,
          ...(ct
            ? {
                [`Amount ${compareName}`]: ct.sales,
                [`Share ${compareName} (%)`]: ct.sales > 0 ? 100 : 0,
                'Change (%)': data.change?.sales ?? '',
              }
            : {}),
        },
      },
    });
  }, [
    data,
    methods,
    money,
    shownCompare,
    compareName,
    periodName,
    branchIds,
    from,
    to,
    onLoaded,
  ]);

  if (error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <ErrorInterface error={error} />
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-brand-blue text-sm hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <Spinner />;

  const excludedLine = (summary) =>
    data.exclude && summary
      ? `${formatCount(summary.count)} sale${summary.count === 1 ? '' : 's'} left out (${[
          data.exclude.aboveAmount &&
            `above ${money(data.exclude.aboveAmount)}`,
          data.exclude.scheduledOrders && 'scheduled orders',
        ]
          .filter(Boolean)
          .join(' or ')}): ${money(summary.amount)}`
      : null;

  const segment = (on) =>
    `px-3 py-1.5 rounded-md text-sm flex items-center gap-1 ${on ? 'bg-brand-blue text-white' : 'text-text-gray hover:bg-gray-shadow10'}`;

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <p className="mx-3 sm:mx-5 mt-3 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black leading-snug">
        <span className="font-semibold">What customers paid</span>, after
        discounts and including tax. A sale paid by more than one method (a
        deposit by transfer, the balance in cash) counts under each, by the
        amount each paid.
        {data.totals.unpaid > 0 &&
          ' Unpaid: the part of sales not paid yet, or sales with no payment recorded.'}
      </p>

      {data.exclude && (
        <div className="mx-3 sm:mx-5 rounded-lg bg-green-shadow7 px-3 py-2 text-xs flex flex-wrap gap-x-4 gap-y-1">
          <span className="font-semibold">Filters on:</span>
          {excludedLine(data.excluded) && (
            <span>{excludedLine(data.excluded)}</span>
          )}
          {shownCompare && excludedLine(data.compareExcluded) && (
            <span>
              {compareName}: {excludedLine(data.compareExcluded)}
            </span>
          )}
        </div>
      )}

      {/* headline figures, one card per payment type */}
      <section className="mx-3 sm:mx-5">
        <PaymentTypeCards
          data={data}
          methods={methods}
          money={money}
          periodName={periodName}
          compareName={compareName}
        />
      </section>

      {/* doughnut or table */}
      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Sales by payment type</h3>
          <div className="flex flex-wrap items-center gap-2">
            {view === 'table' && (
              <>
                <div
                  className="flex rounded-lg border border-gray-border p-0.5"
                  role="group"
                  aria-label="Rows by"
                >
                  {GROUPINGS.map((g) => (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => setGrouping(g.key)}
                      aria-pressed={grouping === g.key}
                      className={segment(grouping === g.key)}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                <select
                  value={shownMethod}
                  onChange={(e) => setMethod(e.target.value)}
                  aria-label="Payment type"
                  className="h-9 rounded-lg border border-brand-green px-2 text-sm text-brand-green font-semibold bg-white"
                >
                  <option value="all">All payment types</option>
                  {methods.map((m) => (
                    <option key={m.key} value={m.key}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </>
            )}
            <div
              className="flex rounded-lg border border-gray-border p-0.5"
              role="group"
              aria-label="View"
            >
              {[
                { key: 'chart', label: 'Chart', Icon: FaChartPie },
                { key: 'table', label: 'Table', Icon: FaTable },
              ].map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => setView(v.key)}
                  aria-pressed={view === v.key}
                  className={segment(view === v.key)}
                >
                  <v.Icon className="text-xs" /> {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {view === 'chart' ? (
          <PaymentTypeDonut
            data={data}
            methods={methods}
            money={money}
            periodName={periodName}
            compareName={compareName}
          />
        ) : (
          <PaymentTypeTable
            rows={rows}
            compareRows={compareRows}
            totals={data.totals}
            compareTotals={shownCompare ? data.compareTotals : null}
            methods={methods}
            method={shownMethod}
            money={money}
            periodName={periodName}
            compareName={compareName}
          />
        )}
      </section>
    </div>
  );
};

export default SalesByPaymentType;
