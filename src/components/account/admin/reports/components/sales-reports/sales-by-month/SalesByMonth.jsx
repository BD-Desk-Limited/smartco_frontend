import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaChartLine, FaMedal, FaTable } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchMonthlySalesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import { COMPARE_COLOR, PERIOD_COLOR } from '../daily-sales/DailySalesChart';
import SellerTrendChart from '../sales-by-seller/SellerTrendChart';
import MonthlySalesTable from './MonthlySalesTable';
import { lastMonths, monthLabel, monthsBetween } from './monthFormat';

const MAX_MONTHS = 24; // the server's limit too

const METRICS = [
  { key: 'sales', label: 'Sales', money: true },
  { key: 'transactions', label: 'Transactions', money: false },
  { key: 'average', label: 'Avg spent', money: true },
  { key: 'perTradingDay', label: 'Per trading day', money: true },
];

/*
  "Sales by Month" tab: Daily Sales by calendar month (at most 24 months), as a line chart or a
  table, for sales, transactions, average spent or sales per trading day (a day with at least one
  sale). A month the period covers only part of is marked "partial", so a short month is not
  misread as a bad one. With Compare on, month 1 is matched with month 1. Gives the page its branch
  list, insight and export through onLoaded.
*/
const SalesByMonth = ({ filters, setFilters, onLoaded }) => {
  const {
    from,
    to,
    branchIds,
    compare,
    exclude = null,
    taxBasis,
    discounts,
  } = filters;
  const span = monthsBetween(from, to);
  const compareSpan = compare ? monthsBetween(compare.from, compare.to) : 0;
  const tooLong = span > MAX_MONTHS;
  const compareTooLong = compareSpan > MAX_MONTHS;

  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    compare,
    exclude,
    taxBasis,
    discounts,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [metricKey, setMetricKey] = useState('sales');
  const [view, setView] = useState('chart');
  const loading =
    !tooLong && !compareTooLong && result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    if (tooLong || compareTooLong) return undefined;
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchMonthlySalesReportService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt, tooLong, compareTooLong]);

  const money = useCallback(
    (value, opts) => formatMoney(value, data?.currency, opts),
    [data?.currency]
  );
  const metric = METRICS.find((m) => m.key === metricKey) || METRICS[0];
  const format = useCallback(
    (v, opts) => (metric.money ? money(v, opts) : formatCount(v, opts)),
    [metric.money, money]
  );

  const shownCompare = data?.compareMonths
    ? data.compareRange && compare
    : null;
  const periodName = rangeLabel(from, to);
  const compareName = shownCompare
    ? rangeLabel(shownCompare.from, shownCompare.to)
    : null;

  const exclusion = data?.exclude;
  const excludedText = useCallback(
    (summary) => {
      if (!exclusion || !summary) return null;
      const why = [
        exclusion.aboveAmount && `above ${money(exclusion.aboveAmount)}`,
        exclusion.scheduledOrders && 'scheduled orders',
      ]
        .filter(Boolean)
        .join(' or ');
      return `${formatCount(summary.count)} sale${summary.count === 1 ? '' : 's'} left out (${why}): ${money(summary.amount)}`;
    },
    [exclusion, money]
  );

  // month 1 with month 1: one row per position in the longer period
  const rows = useMemo(() => {
    if (!data) return [];
    const a = data.months || [];
    const b = data.compareMonths || [];
    const n = shownCompare ? Math.max(a.length, b.length) : a.length;
    return Array.from({ length: n }, (_, i) => ({
      ...(a[i] || {
        date: null,
        sales: 0,
        transactions: 0,
        average: 0,
        perTradingDay: 0,
      }),
      compare: shownCompare ? b[i] || null : null,
    }));
  }, [data, shownCompare]);

  // no point for an average without sales
  const chartRows = useMemo(() => {
    const pointOf = (m) => {
      if (!m) return null;
      if (
        !m.transactions &&
        (metricKey === 'average' || metricKey === 'perTradingDay')
      )
        return null;
      return m[metricKey];
    };
    return rows.map((r) => ({
      date: r.date || r.compare?.date,
      value: pointOf(r.date ? r : null),
      compareDate: r.compare?.date || null,
      compareValue: pointOf(r.compare),
    }));
  }, [rows, metricKey]);

  // insight and export for the page
  useEffect(() => {
    if (!data || tooLong || compareTooLong) return;
    const t = data.totals;
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];
    const partial = data.months
      .filter((m) => m.partial)
      .map((m) => monthLabel(m.date));
    const quiet = t.months - t.monthsWithSales;
    let insight =
      `${periodName}: ${money(t.sales)} from ${formatCount(t.transactions)} sale(s) over ${t.months} month(s), ` +
      `${money(t.perTradingDay)} per trading day.` +
      (t.best
        ? ` Best${t.best.partial ? '' : ' whole'} month: ${monthLabel(t.best.date)} (${money(t.best.sales)}).`
        : '') +
      (quiet > 0 ? ` No sales in ${quiet} month(s).` : '') +
      (partial.length
        ? ` ${partial.join(' and ')} ${partial.length === 1 ? 'is' : 'are'} only partly in the period.`
        : '') +
      (excludedText(data.excluded) ? ` ${excludedText(data.excluded)}.` : '');
    if (shownCompare && data.change) {
      const c = formatChange(data.change.sales);
      insight += c
        ? ` Sales ${c} against ${compareName}.`
        : ` Nothing sold in ${compareName} to compare with.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Sales by Month',
        fileName: `sales-by-month_${from}_${to}`,
        metadata: {
          Report: 'Sales by Month',
          Period: periodName,
          ...(compareName
            ? { 'Compared with': `${compareName} (month 1 with month 1)` }
            : {}),
          Branches: branchNames,
          ...(data.exclude
            ? {
                'Left out': [
                  data.exclude.aboveAmount &&
                    `sales above ${money(data.exclude.aboveAmount)}`,
                  data.exclude.scheduledOrders && 'scheduled orders',
                ].filter(Boolean),
                'Sales left out': excludedText(data.excluded),
              }
            : {}),
          Figures: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          ...(partial.length ? { 'Partial months': partial } : {}),
          Generated: new Date().toLocaleString(),
        },
        data: rows.map((r) => ({
          Month: r.date
            ? `${monthLabel(r.date)}${r.partial ? ` (partial, ${r.days} days)` : ''}`
            : '-',
          Sales: r.date ? r.sales : '',
          Transactions: r.date ? r.transactions : '',
          'Avg spent': r.date ? r.average : '',
          'Trading days': r.date ? r.tradingDays : '',
          'Per trading day': r.date ? r.perTradingDay : '',
          ...(shownCompare
            ? {
                'Compared month': r.compare
                  ? `${monthLabel(r.compare.date)}${r.compare.partial ? ' (partial)' : ''}`
                  : '-',
                'Compared sales': r.compare ? r.compare.sales : '',
                'Compared transactions': r.compare
                  ? r.compare.transactions
                  : '',
              }
            : {}),
        })),
        totals: {
          Month: `Total (${t.months} months)`,
          Sales: t.sales,
          Transactions: t.transactions,
          'Avg spent': t.average,
          'Trading days': t.tradingDays,
          'Per trading day': t.perTradingDay,
          ...(shownCompare
            ? {
                'Compared month': `Total (${data.compareTotals.months} months)`,
                'Compared sales': data.compareTotals.sales,
                'Compared transactions': data.compareTotals.transactions,
              }
            : {}),
        },
      },
    });
  }, [
    data,
    excludedText,
    rows,
    shownCompare,
    compareName,
    periodName,
    branchIds,
    from,
    to,
    money,
    onLoaded,
    tooLong,
    compareTooLong,
  ]);

  // ---------- a period longer than the tab can show
  if (tooLong || compareTooLong) {
    const which = tooLong ? 'This period' : 'The comparison period';
    const months = tooLong ? span : compareSpan;
    return (
      <div className="m-3 sm:m-5 rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col gap-3 text-sm">
        <p>
          {which} touches {months} months. Sales by month covers up to{' '}
          {MAX_MONTHS} months at a time, so the chart stays readable.
        </p>
        <div className="flex flex-wrap gap-2">
          {tooLong ? (
            <button
              type="button"
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  ...lastMonths(to, MAX_MONTHS),
                }))
              }
              className="h-10 px-4 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1"
            >
              Show the last {MAX_MONTHS} months
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    compare: lastMonths(compare.to, Math.min(span, MAX_MONTHS)),
                  }))
                }
                className="h-10 px-4 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1"
              >
                Compare with the last {Math.min(span, MAX_MONTHS)} months of it
              </button>
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({ ...prev, compare: null }))
                }
                className="h-10 px-4 rounded-lg border border-gray-border text-text-gray hover:bg-white"
              >
                Stop comparing
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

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

  const t = data.totals;
  const ct = shownCompare ? data.compareTotals : null;
  const change = shownCompare ? data.change : null;
  const cards = [
    {
      title: 'Total Sales',
      value: money(t.sales),
      change: change?.sales,
      color: 'bg-brand-green',
    },
    {
      title: 'Transactions',
      value: formatCount(t.transactions),
      change: change?.transactions,
      color: 'bg-[#EE7D00]',
    },
    {
      title: 'Average per Month',
      value: money(t.perMonth),
      subText: `over ${t.months} month${t.months === 1 ? '' : 's'}`,
      change: change?.perMonth,
      color: 'bg-brand-blue',
    },
    {
      title: 'Per Trading Day',
      value: money(t.perTradingDay),
      subText: `${t.tradingDays} day${t.tradingDays === 1 ? '' : 's'} with sales`,
      change: change?.perTradingDay,
      color: 'bg-brand-green',
    },
    {
      title: t.best?.partial ? 'Best Month' : 'Best Whole Month',
      value: t.best ? money(t.best.sales) : '-',
      subText: t.best
        ? `${monthLabel(t.best.date)}${t.best.partial ? ' (partial)' : ''}`
        : 'no sales yet',
      noChange: true,
    },
  ];
  const winner = ct
    ? t.sales === ct.sales
      ? null
      : t.sales > ct.sales
        ? 'period'
        : 'compare'
    : null;
  const hasPartial = data.months.some((m) => m.partial);

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <BasisNotice basis={data.basis} discounts={t.discount} money={money} />

      {data.exclude && (
        <div className="mx-3 sm:mx-5 mt-3 rounded-lg bg-green-shadow7 px-3 py-2 text-xs text-text-black flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold">Filters on:</span>
          {excludedText(data.excluded) && (
            <span>{excludedText(data.excluded)}</span>
          )}
          {shownCompare && excludedText(data.compareExcluded) && (
            <span>
              {compareName}: {excludedText(data.compareExcluded)}
            </span>
          )}
          <button
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, exclude: null }))}
            className="text-brand-blue hover:underline"
          >
            Clear filters
          </button>
        </div>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 p-3 sm:p-4 justify-items-center">
        {cards.map((card) => (
          <KpiCard
            key={card.title}
            {...card}
            showChange={Boolean(shownCompare) && !card.noChange}
          />
        ))}
      </section>

      {/* period against period, the medal on the better one */}
      {ct && (
        <section className="mx-3 sm:mx-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { key: 'period', name: periodName, totals: t, color: PERIOD_COLOR },
            {
              key: 'compare',
              name: compareName,
              totals: ct,
              color: COMPARE_COLOR,
            },
          ].map((p) => (
            <div
              key={p.key}
              className="rounded-xl border border-gray-border p-3 flex items-center gap-3"
              style={{ borderLeft: `4px solid ${p.color}` }}
            >
              <div className="flex-1 min-w-0">
                <p className="text-xs text-text-gray truncate">{p.name}</p>
                <p className="text-lg font-semibold">{money(p.totals.sales)}</p>
                <p className="text-xs text-text-gray">
                  {formatCount(p.totals.transactions)} sales ·{' '}
                  {money(p.totals.perMonth)} a month
                </p>
              </div>
              {winner === p.key && (
                <FaMedal
                  className="text-amber-500 text-2xl shrink-0"
                  title="Higher sales"
                />
              )}
            </div>
          ))}
        </section>
      )}

      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Sales by Month</h3>
          <div className="flex flex-wrap items-center gap-2">
            {(view === 'chart' || shownCompare) && (
              <div
                className="flex flex-wrap rounded-lg border border-gray-border p-0.5"
                role="group"
                aria-label="Show"
              >
                {METRICS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setMetricKey(m.key)}
                    aria-pressed={metricKey === m.key}
                    className={`px-3 py-1.5 rounded-md text-sm ${metricKey === m.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
            <div
              className="flex rounded-lg border border-gray-border p-0.5"
              role="group"
              aria-label="View"
            >
              {[
                { key: 'chart', label: 'Chart', Icon: FaChartLine },
                { key: 'table', label: 'Table', Icon: FaTable },
              ].map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => setView(v.key)}
                  aria-pressed={view === v.key}
                  className={`px-3 py-1.5 rounded-md text-sm flex items-center gap-1 ${view === v.key ? 'bg-brand-blue text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
                >
                  <v.Icon className="text-xs" /> {v.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {view === 'chart' ? (
          <SellerTrendChart
            rows={chartRows}
            format={format}
            metricLabel={metric.label}
            periodName={periodName}
            compareName={compareName}
          />
        ) : (
          <MonthlySalesTable
            rows={rows}
            totals={t}
            compareTotals={ct}
            metric={metric}
            money={money}
            comparing={Boolean(shownCompare)}
            periodName={periodName}
            compareName={compareName}
          />
        )}
        <p className="text-xs text-text-gray">
          {hasPartial &&
            'Months marked partial are only partly inside the period, so they look smaller than a whole month. '}
          Per trading day counts only days with at least one sale.
          {shownCompare &&
            ` Month 1 of ${periodName} is matched with month 1 of ${compareName}, and so on.`}
        </p>
      </section>
    </div>
  );
};

export default SalesByMonth;
