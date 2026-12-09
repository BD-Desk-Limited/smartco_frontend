import React, { useCallback, useEffect, useState } from 'react';
import {
  FaArrowLeft,
  FaChartLine,
  FaMedal,
  FaStore,
  FaTable,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchSellerTrendService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import {
  bucketLabel,
  formatChange,
  formatCount,
  formatMoney,
} from '../../../reportFormat';
import { daysBetween } from '../daily-sales/dailyFormat';
import SellerAvatar from './SellerAvatar';
import SellerTrendChart from './SellerTrendChart';

const METRICS = [
  { key: 'sales', label: 'Revenue', money: true },
  { key: 'transactions', label: 'Transactions', money: false },
];
const GRANULARITIES = [
  { key: 'month', label: 'Monthly' },
  { key: 'day', label: 'Daily' },
];
const DAILY_UP_TO = 92; // the server gives days only up to this many

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const pctChange = (a, b) =>
  b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null;

const Medal = () => (
  <FaMedal className="text-2xl m-2" style={{ color: '#E5A800' }} />
);

/*
  One seller's sales trend in the period: their best month, and a chart or table by month or day,
  by revenue or transactions. Comparing adds the comparison period, matched by position.
  Replaces the page's export with this seller's rows while open.
*/
const SellerTrend = ({
  seller,
  filters,
  periodName,
  compareName,
  branchNames,
  onLoaded,
  onBack,
}) => {
  const { from, to, branchIds, compare, exclude, taxBasis, discounts } =
    filters;
  const canDaily =
    daysBetween(from, to) <= DAILY_UP_TO &&
    (!compare || daysBetween(compare.from, compare.to) <= DAILY_UP_TO);
  const [granularity, setGranularity] = useState(canDaily ? 'day' : 'month');
  const requestKey = JSON.stringify({
    sellerId: seller._id,
    granularity,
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
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchSellerTrendService(JSON.parse(requestKey)).then((response) => {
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
  const metric = METRICS.find((m) => m.key === metricKey);
  const format = useCallback(
    (v, opts) => (metric.money ? money(v, opts) : formatCount(v, opts)),
    [metric.money, money]
  );
  const comparing = Boolean(data?.compareRows && compareName);

  // this seller's rows are what the page exports while the trend is open
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const best = data.bestMonth;
    let insight = `${data.seller.name}, ${periodName}: ${money(t.sales)} from ${formatCount(t.transactions)} sale(s), ${money(t.average)} per sale.`;
    if (best) {
      insight += ` Best month ${bucketLabel(best.date)} (${money(best.sales)}${best.aboveAverage !== null ? `, ${formatChange(best.aboveAverage)} on their average month` : ''}).`;
    }
    if (comparing && data.change) {
      const c = formatChange(data.change.sales);
      if (c) insight += ` Sales ${c} against ${compareName}.`;
    }
    onLoaded({
      insight,
      export: {
        title: `Sales by Seller - ${data.seller.name}`,
        fileName: `seller-sales_${data.seller.name.replace(/\s+/g, '-').toLowerCase()}_${from}_${to}`,
        metadata: {
          Report: 'Sales by Seller (trend)',
          Seller: data.seller.name,
          ...(data.seller.staffId ? { 'Staff ID': data.seller.staffId } : {}),
          Period: periodName,
          ...(comparing ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          'Rows by': data.granularity === 'day' ? 'Day' : 'Month',
          Figures: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          Generated: new Date().toLocaleString(),
        },
        data: data.rows.map((r, i) => ({
          Date: bucketLabel(r.date),
          Sales: r.sales,
          Transactions: r.transactions,
          'Avg spent': r.average,
          ...(comparing
            ? {
                [`Sales ${compareName}`]: data.compareRows[i]?.sales ?? '',
                [`Transactions ${compareName}`]:
                  data.compareRows[i]?.transactions ?? '',
              }
            : {}),
        })),
        totals: {
          Date: 'Total',
          Sales: t.sales,
          Transactions: t.transactions,
          'Avg spent': t.average,
          ...(comparing
            ? {
                [`Sales ${compareName}`]: data.compareTotals.sales,
                [`Transactions ${compareName}`]:
                  data.compareTotals.transactions,
              }
            : {}),
        },
      },
    });
  }, [
    data,
    money,
    comparing,
    compareName,
    periodName,
    branchNames,
    from,
    to,
    onLoaded,
  ]);

  const segment = (on, color = 'bg-brand-green') =>
    `px-3 py-1.5 rounded-md text-sm flex items-center gap-1 ${on ? `${color} text-white` : 'text-text-gray hover:bg-gray-shadow10'}`;

  const header = (
    <div className="mx-3 sm:mx-5 mt-3 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-brand-blue hover:underline"
      >
        <FaArrowLeft className="text-xs" /> All sellers
      </button>
      <SellerAvatar
        id={seller._id}
        name={seller.name}
        photo={data?.seller?.photo || seller.photo}
      />
      <div className="min-w-0">
        <h3 className="font-semibold leading-tight">
          {seller.name}&apos;s sales trend
        </h3>
        {seller.staffId && (
          <p className="text-xs text-text-gray">Staff ID {seller.staffId}</p>
        )}
      </div>
    </div>
  );

  if (error && !data) {
    return (
      <div className="flex flex-col gap-4">
        {header}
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
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Spinner />
      </div>
    );
  }

  const t = data.totals;
  const ct = comparing ? data.compareTotals : null;
  const best = data.bestMonth;

  return (
    <div
      className={`flex flex-col gap-4 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {header}
      {error && <ErrorInterface error={error} />}

      <section className="flex flex-wrap justify-center gap-3 px-3 sm:px-4">
        <KpiCard
          title="Best month"
          value={best ? money(best.sales) : '-'}
          subText={
            best
              ? `${bucketLabel(best.date)}${best.aboveAverage !== null ? ` · ${formatChange(best.aboveAverage)} on their average month` : ''}`
              : 'no sales in this period'
          }
          RightBatch={{ show: Boolean(best), batch: Medal }}
        />
        <KpiCard
          title="Sales"
          value={money(t.sales)}
          subText={
            ct
              ? `${money(ct.sales)} in ${compareName}`
              : `${formatCount(t.transactions)} transactions`
          }
          change={data.change?.sales}
          showChange={Boolean(ct)}
        />
        <KpiCard
          title="Avg spent"
          value={money(t.average)}
          subText="per sale"
          change={data.change?.average}
          showChange={Boolean(ct)}
          color="bg-[#EE7D00]"
        />
      </section>

      {/* the seller's sales in each branch of the report (only branches the viewer can see) */}
      {seller.branches?.length > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-2">
          <h4 className="font-semibold text-sm flex items-center gap-1.5">
            <FaStore className="text-xs text-text-gray" /> By branch
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-shadow10">
                <tr>
                  <th className={`${th} text-left`}>Branch</th>
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>Transactions</th>
                  <th className={`${th} text-right`}>Avg spent</th>
                  <th className={`${th} text-right`}>Share</th>
                  {comparing && (
                    <th className={`${th} text-right`}>
                      Sales vs{' '}
                      <span className="normal-case">{compareName}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {seller.branches.map((b) => (
                  <tr
                    key={b._id}
                    className={`border-t border-gray-border ${b.transactions ? '' : 'text-text-gray'}`}
                  >
                    <td className={td}>{b.name}</td>
                    <td className={`${td} text-right font-medium`}>
                      {money(b.sales)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(b.transactions)}
                    </td>
                    <td className={`${td} text-right`}>
                      {b.transactions ? money(b.average) : '-'}
                    </td>
                    <td className={`${td} text-right`}>
                      <span className="inline-flex items-center gap-2 justify-end">
                        <span className="hidden sm:inline-block h-1.5 w-16 rounded-full bg-gray-shadow10 overflow-hidden">
                          <span
                            className="block h-full bg-brand-green"
                            style={{ width: `${Math.min(b.share, 100)}%` }}
                          />
                        </span>
                        {b.share}%
                      </span>
                    </td>
                    {comparing && (
                      <td
                        className={`${td} text-right ${b.change > 0 ? 'text-green-700' : b.change < 0 ? 'text-error' : 'text-text-gray'}`}
                      >
                        {formatChange(b.change) || (b.sales > 0 ? 'new' : '-')}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="Rows by"
          >
            {GRANULARITIES.map((g) => (
              <button
                key={g.key}
                type="button"
                disabled={g.key === 'day' && !canDaily}
                title={
                  g.key === 'day' && !canDaily
                    ? `Daily covers up to ${DAILY_UP_TO} days`
                    : undefined
                }
                onClick={() => setGranularity(g.key)}
                aria-pressed={data.granularity === g.key}
                className={`${segment(data.granularity === g.key)} disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="Figure"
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
                className={segment(view === v.key, 'bg-brand-blue')}
              >
                <v.Icon className="text-xs" /> {v.label}
              </button>
            ))}
          </div>
        </div>

        {view === 'chart' ? (
          <SellerTrendChart
            rows={data.rows.map((r, i) => ({
              date: r.date,
              value: r[metricKey],
              compareDate: comparing ? data.compareRows[i]?.date || null : null,
              compareValue: comparing
                ? (data.compareRows[i]?.[metricKey] ?? null)
                : null,
            }))}
            format={format}
            metricLabel={metric.label}
            periodName={periodName}
            compareName={comparing ? compareName : null}
          />
        ) : (
          <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-shadow10 z-10">
                <tr>
                  <th className={`${th} text-left`}>Date</th>
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>Transactions</th>
                  <th className={`${th} text-right`}>Avg spent</th>
                  {comparing && (
                    <>
                      <th className={`${th} text-right`}>
                        {metric.label} ·{' '}
                        <span className="normal-case">{compareName}</span>
                      </th>
                      <th className={`${th} text-right`}>Change</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r, i) => {
                  const c = comparing ? data.compareRows[i] : null;
                  const change = c
                    ? pctChange(r[metricKey], c[metricKey])
                    : null;
                  return (
                    <tr
                      key={r.date}
                      className={`border-t border-gray-border ${r.transactions ? '' : 'text-text-gray'}`}
                    >
                      <td className={td}>
                        {bucketLabel(r.date)}
                        {best?.date === r.date && (
                          <FaMedal
                            className="inline ml-1"
                            style={{ color: '#E5A800' }}
                            title="Best month"
                          />
                        )}
                      </td>
                      <td className={`${td} text-right font-medium`}>
                        {money(r.sales)}
                      </td>
                      <td className={`${td} text-right`}>
                        {formatCount(r.transactions)}
                      </td>
                      <td className={`${td} text-right`}>
                        {r.transactions ? money(r.average) : '-'}
                      </td>
                      {comparing && (
                        <>
                          <td className={`${td} text-right`}>
                            {c ? format(c[metricKey]) : '-'}
                          </td>
                          <td
                            className={`${td} text-right ${change > 0 ? 'text-green-700' : change < 0 ? 'text-error' : 'text-text-gray'}`}
                          >
                            {formatChange(change) || '-'}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="sticky bottom-0 bg-white">
                <tr className="border-t-2 border-gray-border font-semibold">
                  <td className={td}>Total</td>
                  <td className={`${td} text-right`}>{money(t.sales)}</td>
                  <td className={`${td} text-right`}>
                    {formatCount(t.transactions)}
                  </td>
                  <td className={`${td} text-right`}>{money(t.average)}</td>
                  {comparing && (
                    <>
                      <td className={`${td} text-right`}>
                        {format(ct[metricKey])}
                      </td>
                      <td className={`${td} text-right`}>
                        {formatChange(data.change?.[metricKey]) || '-'}
                      </td>
                    </>
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default SellerTrend;
