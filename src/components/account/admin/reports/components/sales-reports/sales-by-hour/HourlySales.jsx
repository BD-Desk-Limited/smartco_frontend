import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaChartLine, FaMedal, FaTable, FaThLarge } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchHourlySalesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import { COMPARE_COLOR, PERIOD_COLOR } from '../daily-sales/DailySalesChart';
import HourlySalesChart from './HourlySalesChart';
import HourlySalesTable from './HourlySalesTable';
import HourlyHeatmap from './HourlyHeatmap';
import PeakHours from './PeakHours';
import {
  METRICS,
  hourClock,
  hourName,
  peakHours,
  shareOf,
  shownHours,
} from './hourFormat';

const DAYS = [
  { key: 'all', label: 'All days' },
  { key: 'weekdays', label: 'Mon - Fri' },
  { key: 'weekends', label: 'Sat - Sun' },
];
const PEAKS = 5;

const Medal = () => (
  <FaMedal
    className="text-2xl m-2"
    style={{ color: '#E5A800' }}
    title="Higher"
  />
);

/*
  "Sales by Hour" tab: the period's sales by the hour of the day they were made (every day of the
  period added up), to find the peak and quiet hours. Revenue follows the Gross/Net and discount
  switches; transactions are the number of sales. Days narrows to weekdays or weekends. Compare
  puts the same hours of another period beside it. Gives the page its branch list, insight and
  export through onLoaded.
*/
const HourlySales = ({ filters, onLoaded }) => {
  const {
    from,
    to,
    branchIds,
    compare,
    exclude = null,
    taxBasis,
    discounts,
  } = filters;
  const [days, setDays] = useState('all');
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    compare,
    exclude,
    taxBasis,
    discounts,
    days,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [metricKey, setMetricKey] = useState('sales');
  const [view, setView] = useState('chart');
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchHourlySalesReportService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const money = useCallback(
    (value, opts) => formatMoney(value, data?.currency, opts),
    [data?.currency]
  );
  const metric = METRICS.find((m) => m.key === metricKey) || METRICS[0];
  const format = useCallback(
    (v, opts) => (metric.money ? money(v, opts) : formatCount(v, opts)),
    [metric.money, money]
  );

  const shownCompare = data?.compareTotals ? compare : null;
  const periodName = rangeLabel(from, to);
  const compareName = shownCompare
    ? rangeLabel(shownCompare.from, shownCompare.to)
    : null;
  const daysLabel = DAYS.find((d) => d.key === (data?.days || days))?.label;

  // the hours from the first to the last with a sale, each with its comparison hour
  const rows = useMemo(() => {
    if (!data) return [];
    const compareHours = shownCompare ? data.compareHours : null;
    const { first, last } = shownHours(data.hours, compareHours);
    return data.hours
      .filter((h) => h.hour >= first && h.hour <= last)
      .map((h) => ({
        ...h,
        compare: compareHours ? compareHours[h.hour] : null,
      }));
  }, [data, shownCompare]);

  const peaks = useMemo(
    () => ({
      period: peakHours(data?.hours, metricKey, PEAKS),
      compare: shownCompare
        ? peakHours(data?.compareHours, metricKey, PEAKS)
        : [],
    }),
    [data, metricKey, shownCompare]
  );

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const ct = shownCompare ? data.compareTotals : null;
    const top = peakHours(data.hours, 'sales', 3);
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];

    let insight = `${periodName} (${daysLabel?.toLowerCase()}): ${money(t.sales)} from ${formatCount(t.transactions)} sale(s) over ${t.activeHours} trading hour(s).`;
    if (top.length) {
      insight += ` Peak hour ${hourName(top[0].hour)} (${shareOf(top[0].sales, t.sales)}% of revenue).`;
      if (top.length > 1) {
        const share = shareOf(
          top.reduce((s, h) => s + h.sales, 0),
          t.sales
        );
        insight += ` The top ${top.length} hours bring ${share}% of revenue.`;
      }
      const busiest = peakHours(data.hours, 'transactions', 1)[0];
      if (busiest && busiest.hour !== top[0].hour) {
        insight += ` Busiest by number of sales: ${hourName(busiest.hour)} (${formatCount(busiest.transactions)}).`;
      }
    }
    if (ct && data.change) {
      const c = formatChange(data.change.sales);
      if (c) insight += ` Revenue ${c} against ${compareName}.`;
      const then = peakHours(data.compareHours, 'sales', 1)[0];
      if (then && top[0]) {
        insight +=
          then.hour === top[0].hour
            ? ' Same peak hour as then.'
            : ` The peak moved from ${hourName(then.hour)}.`;
      }
    }

    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Sales by Hour',
        fileName: `sales-by-hour_${from}_${to}`,
        metadata: {
          Report: 'Sales by Hour',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          Days: daysLabel,
          Figures: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          'Time zone': data.timezone,
          Generated: new Date().toLocaleString(),
        },
        data: rows.map((r) => ({
          Hours: hourClock(r.hour),
          Revenue: r.sales,
          Transactions: r.transactions,
          'Avg sale': r.average,
          'Share of revenue (%)': shareOf(r.sales, t.sales) ?? 0,
          ...(ct
            ? {
                [`Revenue ${compareName}`]: r.compare?.sales ?? 0,
                [`Transactions ${compareName}`]: r.compare?.transactions ?? 0,
              }
            : {}),
        })),
        totals: {
          Hours: 'Total',
          Revenue: t.sales,
          Transactions: t.transactions,
          'Avg sale': t.average,
          'Share of revenue (%)': t.sales > 0 ? 100 : 0,
          ...(ct
            ? {
                [`Revenue ${compareName}`]: ct.sales,
                [`Transactions ${compareName}`]: ct.transactions,
              }
            : {}),
        },
      },
    });
  }, [
    data,
    rows,
    money,
    shownCompare,
    compareName,
    periodName,
    daysLabel,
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

  const t = data.totals;
  const ct = shownCompare ? data.compareTotals : null;
  const winner =
    ct && t[metricKey] !== ct[metricKey]
      ? t[metricKey] > ct[metricKey]
        ? 'period'
        : 'compare'
      : null;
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
  const segment = (on, color = 'bg-brand-green') =>
    `px-3 py-1.5 rounded-md text-sm flex items-center gap-1 ${on ? `${color} text-white` : 'text-text-gray hover:bg-gray-shadow10'}`;

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <BasisNotice basis={data.basis} discounts={t.discount} money={money} />

      {/* this tab's own filters: which days, and the figure the peaks rank by */}
      <div className="mx-3 sm:mx-5 flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex rounded-lg border border-gray-border p-0.5"
          role="group"
          aria-label="Days of the week"
        >
          {DAYS.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setDays(d.key)}
              aria-pressed={days === d.key}
              className={segment(days === d.key)}
            >
              {d.label}
            </button>
          ))}
        </div>
        <div
          className="flex rounded-lg border border-gray-border p-0.5"
          role="group"
          aria-label="Rank by"
        >
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => setMetricKey(m.key)}
              aria-pressed={metricKey === m.key}
              className={segment(metricKey === m.key)}
            >
              By {m.label.toLowerCase()}
            </button>
          ))}
        </div>
      </div>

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

      {/* headline figure(s); comparing, the medal on the higher period */}
      <section className="flex flex-wrap justify-center gap-3 px-3 sm:px-4">
        {ct ? (
          [
            { key: 'period', name: periodName, totals: t, change: data.change },
            { key: 'compare', name: compareName, totals: ct, change: null },
          ].map((p) => (
            <KpiCard
              key={p.key}
              title={p.name}
              value={format(p.totals[metricKey])}
              subText={`${metric.label} · ${p.totals.activeHours} trading hours`}
              change={p.change?.[metricKey]}
              showChange={Boolean(p.change)}
              RightBatch={{ show: winner === p.key, batch: Medal }}
            />
          ))
        ) : (
          <>
            <KpiCard
              title="Total Hourly Sales"
              value={money(t.sales)}
              subText={`${formatCount(t.transactions)} sales over ${t.activeHours} trading hours`}
            />
            <KpiCard
              title="Average per Sale"
              value={money(t.average)}
              color="bg-[#EE7D00]"
            />
          </>
        )}
      </section>

      {/* peak hours, one row per period */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <h3 className="font-semibold text-center">
          Peak hours by {metric.label.toLowerCase()}
        </h3>
        <PeakHours
          title={ct ? periodName : null}
          peaks={peaks.period}
          total={t[metricKey]}
          metric={metric}
          format={format}
          accent={ct ? PERIOD_COLOR : undefined}
        />
        {ct && (
          <PeakHours
            title={compareName}
            peaks={peaks.compare}
            total={ct[metricKey]}
            metric={metric}
            format={format}
            accent={COMPARE_COLOR}
          />
        )}
      </section>

      {/* chart or table */}
      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Sales by hour</h3>
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="View"
          >
            {[
              { key: 'chart', label: 'Chart', Icon: FaChartLine },
              { key: 'table', label: 'Table', Icon: FaTable },
              { key: 'heatmap', label: 'Busiest times', Icon: FaThLarge },
            ].map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setView(v.key)}
                aria-pressed={view === v.key}
                className={segment(view === v.key, 'bg-brand-blue')}
              >
                <v.Icon className="text-xs" /> {v.label}
              </button>
            ))}
          </div>
        </div>

        {view === 'heatmap' ? (
          <HourlyHeatmap grid={data.grid} metric={metric} format={format} />
        ) : t.transactions === 0 && !(ct?.transactions > 0) ? (
          <p className="text-sm text-text-gray py-8 text-center">
            No sales in this period.
          </p>
        ) : view === 'chart' ? (
          <HourlySalesChart
            rows={rows.map((r) => ({
              hour: r.hour,
              value: r[metricKey],
              compareValue: r.compare ? r.compare[metricKey] : null,
            }))}
            format={format}
            metricLabel={metric.label}
            periodName={periodName}
            compareName={compareName}
          />
        ) : (
          <HourlySalesTable
            rows={rows}
            totals={t}
            compareTotals={ct}
            metric={metric}
            money={money}
            count={formatCount}
            periodName={periodName}
            compareName={compareName}
          />
        )}
        <p className="text-xs text-text-gray">
          Each hour adds up every {days === 'all' ? 'day' : daysLabel} of the
          period, by when the sale was completed ({data.timezone} time). Hours
          before the first and after the last sale are left out.
        </p>
      </section>
    </div>
  );
};

export default HourlySales;
