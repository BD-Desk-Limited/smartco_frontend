import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaChartLine, FaMedal, FaTable } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchDailySalesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import DailySalesChart, {
  COMPARE_COLOR,
  PERIOD_COLOR,
} from './DailySalesChart';
import DailySalesTable from './DailySalesTable';
import { dayLabel, daysBetween, lastDays } from './dailyFormat';
import { usePlan } from '@/utilities/planFeatures';

const MAX_DAYS = 92; // the server's limit too

const METRICS = [
  { key: 'sales', label: 'Sales', money: true },
  { key: 'transactions', label: 'Transactions', money: false },
  { key: 'average', label: 'Avg spent', money: true },
];

/*
  "Daily Sales" tab: the period day by day (at most 92 days), as a line chart or a table, for sales,
  transactions or average spent. With Compare on, day 1 of each period is matched with day 1 of the
  other. Gives the page its branch list, insight and export through onLoaded.
*/
const DailySales = ({ filters, setFilters, onLoaded }) => {
  const Plan_feature_includes = usePlan().has; // for the Shift filter.
  const {
    from,
    to,
    branchIds,
    compare,
    exclude = null,
    taxBasis,
    discounts,
  } = filters;
  // days without sales: 'count' (a ₦0 day) or 'closed' (left out of daily averages, chart gaps)
  const closedDays = filters.emptyDays === 'closed';
  const span = daysBetween(from, to);
  const compareSpan = compare ? daysBetween(compare.from, compare.to) : 0;
  const tooLong = span > MAX_DAYS;
  const compareTooLong = compareSpan > MAX_DAYS;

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
  const [view, setView] = useState('chart'); // 'chart' | 'table'
  const loading =
    !tooLong && !compareTooLong && result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    if (tooLong || compareTooLong) return undefined;
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchDailySalesReportService(JSON.parse(requestKey)).then((response) => {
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

  // the comparison only once its data has arrived
  const shownCompare = data?.compareDays ? data.compareRange && compare : null;
  const periodName = rangeLabel(from, to);
  const compareName = shownCompare
    ? rangeLabel(shownCompare.from, shownCompare.to)
    : null;

  // the daily average over every day, or only the days with sales
  const totals = useMemo(() => {
    if (!data) return {};
    const adjust = (tot) =>
      tot && {
        ...tot,
        perDay: closedDays
          ? tot.daysWithSales
            ? Math.round((tot.sales / tot.daysWithSales) * 100) / 100
            : 0
          : tot.perDay,
        dayBase: closedDays ? tot.daysWithSales : tot.days,
      };
    const t = adjust(data.totals);
    const ct = data.compareDays ? adjust(data.compareTotals) : null;
    const change = data.change && {
      ...data.change,
      perDay: ct?.perDay
        ? Math.round(((t.perDay - ct.perDay) / Math.abs(ct.perDay)) * 1000) / 10
        : null,
    };
    return { t, ct, change };
  }, [data, closedDays]);

  // what the filters left out, in words ("12 sales above ₦50,000 (₦2.1M)")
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

  // day 1 with day 1: one row per position in the longer period
  const rows = useMemo(() => {
    if (!data) return [];
    const a = data.days || [];
    const b = data.compareDays || [];
    const n = shownCompare ? Math.max(a.length, b.length) : a.length;
    return Array.from({ length: n }, (_, i) => ({
      ...(a[i] || { date: null, sales: 0, transactions: 0, average: 0 }),
      compare: shownCompare ? b[i] || null : null,
    }));
  }, [data, shownCompare]);

  // a day's point: none for a missing day; no average without sales; none on closed days
  const pointOf = (day) => {
    if (!day) return null;
    if (!day.transactions && (metricKey === 'average' || closedDays))
      return null;
    return day[metricKey];
  };
  const chartRows = useMemo(
    () =>
      rows.map((r) => ({
        date: r.date || r.compare?.date,
        value: pointOf(r.date ? r : null),
        compareDate: r.compare?.date || null,
        compareValue: pointOf(r.compare),
      })),
    // pointOf depends only on metricKey and closedDays
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, metricKey, closedDays]
  );

  // insight and export for the page
  useEffect(() => {
    if (!data || tooLong || compareTooLong) return;
    const { t } = totals;
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];
    const quiet = t.days - t.daysWithSales;
    let insight =
      `${periodName}: ${money(t.sales)} from ${formatCount(t.transactions)} sale(s), ` +
      `${money(t.perDay)} a day on average${closedDays ? ' (days with sales only)' : ''}.` +
      (t.best?.sales > 0
        ? ` Best day: ${dayLabel(t.best.date, { weekday: true })} (${money(t.best.sales)}).`
        : '') +
      (quiet > 0
        ? ` No sales on ${quiet} day${quiet === 1 ? '' : 's'}${closedDays ? ', treated as closed' : ''}.`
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
        title: 'Daily Sales',
        fileName: `daily-sales_${from}_${to}`,
        metadata: {
          Report: 'Daily Sales',
          Period: periodName,
          ...(compareName
            ? { 'Compared with': `${compareName} (day 1 with day 1)` }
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
          'Days with no sales': closedDays
            ? 'treated as closed (not in the daily average)'
            : 'counted as ₦0 days',
          Generated: new Date().toLocaleString(),
        },
        data: rows.map((r) => ({
          Day: r.date ? dayLabel(r.date, { weekday: true, year: true }) : '-',
          Sales: r.date ? r.sales : '',
          Transactions: r.date ? r.transactions : '',
          'Avg spent': r.date ? r.average : '',
          ...(shownCompare
            ? {
                'Compared day': r.compare
                  ? dayLabel(r.compare.date, { weekday: true, year: true })
                  : '-',
                'Compared sales': r.compare ? r.compare.sales : '',
                'Compared transactions': r.compare
                  ? r.compare.transactions
                  : '',
                'Compared avg spent': r.compare ? r.compare.average : '',
              }
            : {}),
        })),
        totals: {
          Day: `Total (${t.days} days)`,
          Sales: t.sales,
          Transactions: t.transactions,
          'Avg spent': t.average,
          ...(shownCompare
            ? {
                'Compared day': `Total (${data.compareTotals.days} days)`,
                'Compared sales': data.compareTotals.sales,
                'Compared transactions': data.compareTotals.transactions,
                'Compared avg spent': data.compareTotals.average,
              }
            : {}),
        },
      },
    });
  }, [
    data,
    excludedText,
    totals,
    closedDays,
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
    const days = tooLong ? span : compareSpan;
    return (
      <div className="m-3 sm:m-5 rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col gap-3 text-sm">
        <p>
          {which} is {days} days long. Daily sales covers up to {MAX_DAYS} days
          at a time, so the chart stays readable.
        </p>
        <div className="flex flex-wrap gap-2">
          {tooLong ? (
            <button
              type="button"
              onClick={() =>
                setFilters((prev) => ({ ...prev, ...lastDays(to, MAX_DAYS) }))
              }
              className="h-10 px-4 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1"
            >
              Show the last {MAX_DAYS} days
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    compare: lastDays(compare.to, Math.min(span, MAX_DAYS)),
                  }))
                }
                className="h-10 px-4 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1"
              >
                Compare with the last {Math.min(span, MAX_DAYS)} days of it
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
        <p className="text-xs text-text-gray">
          For longer periods, use the Sales by Month tab.
        </p>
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

  const { t } = totals;
  const ct = shownCompare ? totals.ct : null;
  const change = shownCompare ? totals.change : null;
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
      title: 'Average Spent',
      value: money(t.average),
      change: change?.average,
      color: 'bg-brand-blue',
    },
    {
      title: 'Average per Day',
      value: money(t.perDay),
      subText: closedDays
        ? `over ${t.dayBase} day${t.dayBase === 1 ? '' : 's'} with sales`
        : `over ${t.days} days`,
      change: change?.perDay,
      color: 'bg-brand-green',
    },
    {
      title: 'Best Day',
      value: t.best?.sales > 0 ? money(t.best.sales) : '-',
      subText:
        t.best?.sales > 0
          ? dayLabel(t.best.date, { weekday: true })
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

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      {/* what the figures are: gross or net, before or after cash discounts */}
      <BasisNotice
        basis={data.basis}
        discounts={data.totals.discount}
        money={money}
      />

      {/* what the Filters panel changed */}
      {(data.exclude || closedDays) && (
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
          {closedDays && <span>Days with no sales treated as closed</span>}
          <button
            type="button"
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                exclude: null,
                emptyDays: 'count',
              }))
            }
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
                  {money(p.totals.perDay)} a day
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
          <h3 className="font-semibold">Daily Sales</h3>
          <div className="flex flex-wrap items-center gap-2">
            {/* the metric: the chart and the compare table follow it */}
            {(view === 'chart' || shownCompare) && (
              <div
                className="flex rounded-lg border border-gray-border p-0.5"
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
            {/* Shift filter goes here once shifts exist (higher tier):
                show it when Plan_feature_includes('shifts') (utilities/planFeatures) */}
          </div>
        </div>

        {view === 'chart' ? (
          <DailySalesChart
            rows={chartRows}
            format={format}
            metricLabel={metric.label}
            periodName={periodName}
            compareName={compareName}
          />
        ) : (
          <DailySalesTable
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
        {shownCompare && rows.length > 0 && (
          <p className="text-xs text-text-gray">
            Day 1 of {periodName} is matched with day 1 of {compareName}, and so
            on.
            {data.days.length !== data.compareDays.length &&
              ' The periods are different lengths, so the shorter one ends early.'}
          </p>
        )}
      </section>
    </div>
  );
};

export default DailySales;
