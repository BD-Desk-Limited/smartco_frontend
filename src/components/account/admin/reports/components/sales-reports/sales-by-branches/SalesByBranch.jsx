import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaArrowDown,
  FaArrowUp,
  FaChartBar,
  FaChevronRight,
  FaMedal,
  FaTable,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchBranchSalesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import ProductSalesChart, {
  COMPARE_COLOR,
  PERIOD_COLOR,
} from '../sales-by-products/ProductSalesChart';
import { RankBadge } from '../sales-by-products/ProductRanking';
import BranchDetail from './BranchDetail';

const METRICS = [
  { key: 'sales', label: 'Sales', money: true },
  { key: 'transactions', label: 'Transactions', money: false },
  { key: 'average', label: 'Avg spent', money: true },
  { key: 'perTradingDay', label: 'Per trading day', money: true },
];

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';

const Change = ({ value, isNew }) => {
  const text = formatChange(value);
  if (!text)
    return <span className="text-text-gray">{isNew ? 'new' : '-'}</span>;
  const Icon = value >= 0 ? FaArrowUp : FaArrowDown;
  return (
    <span
      className={`inline-flex items-center gap-1 ${value >= 0 ? 'text-green-700' : 'text-error'}`}
    >
      {text} <Icon className="text-[10px]" />
    </span>
  );
};

/*
  "Sales by Branches" tab: the period's sales (the same ones as Total Sales, on the Gross/Net and
  discount switches) per branch, ranked by sales, transactions, avg spent or sales per trading day.
  Every branch the viewer can see is listed, even with no sales. Clicking a branch opens its trend
  and sellers (BranchDetail). Gives the page its branch list, insight and export through onLoaded.
*/
const SalesByBranch = ({ filters, onLoaded }) => {
  const {
    from,
    to,
    branchIds,
    compare,
    exclude = null,
    taxBasis,
    discounts,
  } = filters;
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
  const [view, setView] = useState('table');
  const [opened, setOpened] = useState(null); // the branch whose detail is open
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchBranchSalesReportService(JSON.parse(requestKey)).then((response) => {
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

  const ranked = useMemo(
    () =>
      [...(data?.branches || [])]
        .sort(
          (a, b) =>
            (b.transactions > 0) - (a.transactions > 0) ||
            b[metricKey] - a[metricKey] ||
            b.sales - a.sales
        )
        .map((b, i) => ({ ...b, rank: b.transactions > 0 ? i + 1 : null })),
    [data, metricKey]
  );

  // insight and export for the page (an open branch gives its own)
  useEffect(() => {
    if (!data || opened) return;
    const t = data.totals;
    const active = ranked.filter((b) => b.transactions > 0);
    const top = active[0];
    const last = active.length > 1 ? active[active.length - 1] : null;
    let insight = `${periodName}: ${formatCount(t.branchesWithSales)} of ${formatCount(t.branches)} branch(es) sold ${money(t.sales)} from ${formatCount(t.transactions)} sale(s).`;
    if (top) {
      insight += ` Top by ${metric.label.toLowerCase()}: ${top.name} (${format(top[metricKey])}${metricKey === 'sales' ? `, ${top.share}% of sales` : ''}).`;
    }
    if (last) {
      insight += ` Lowest: ${last.name} (${format(last[metricKey])}).`;
    }
    const idle = t.branches - t.branchesWithSales;
    if (idle > 0) insight += ` ${idle} branch(es) had no sales.`;
    if (shownCompare && data.change) {
      const c = formatChange(data.change.sales);
      if (c) insight += ` Sales ${c} against ${compareName}.`;
      const moves = data.branches
        .filter(
          (b) => b.change?.sales !== null && b.change?.sales !== undefined
        )
        .sort((a, b) => b.change.sales - a.change.sales);
      if (moves.length > 1) {
        insight += ` Biggest rise: ${moves[0].name} (${formatChange(moves[0].change.sales)}); biggest fall: ${moves[moves.length - 1].name} (${formatChange(moves[moves.length - 1].change.sales)}).`;
      }
    }
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Sales by Branches',
        fileName: `sales-by-branch_${from}_${to}`,
        metadata: {
          Report: 'Sales by Branches',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          'Ranked by': metric.label,
          Figures: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          Generated: new Date().toLocaleString(),
        },
        data: ranked.map((b) => ({
          Rank: b.rank ?? '',
          Branch: b.name,
          Sales: b.sales,
          Transactions: b.transactions,
          'Avg spent': b.average,
          Sellers: b.sellers,
          'Trading days': b.tradingDays,
          'Per trading day': b.perTradingDay,
          'Share of sales (%)': b.share,
          ...(compareName
            ? {
                [`Sales ${compareName}`]: b.compare?.sales ?? 0,
                'Sales change (%)': b.change?.sales ?? '',
              }
            : {}),
        })),
        totals: {
          Rank: '',
          Branch: `Total (${t.branches} branches)`,
          Sales: t.sales,
          Transactions: t.transactions,
          'Avg spent': t.average,
          Sellers: '',
          'Trading days': '',
          'Per trading day': '',
          'Share of sales (%)': t.sales > 0 ? 100 : 0,
          ...(compareName
            ? {
                [`Sales ${compareName}`]: data.compareTotals.sales,
                'Sales change (%)': data.change?.sales ?? '',
              }
            : {}),
        },
      },
    });
  }, [
    data,
    opened,
    ranked,
    metricKey,
    metric.label,
    format,
    money,
    shownCompare,
    compareName,
    periodName,
    branchIds,
    from,
    to,
    onLoaded,
  ]);

  if (opened) {
    return (
      <BranchDetail
        key={opened._id}
        branch={opened}
        filters={filters}
        onLoaded={onLoaded}
        onBack={() => setOpened(null)}
      />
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
  const top = ranked[0]?.transactions > 0 ? ranked[0] : null;
  const winner =
    ct && t.sales !== ct.sales
      ? t.sales > ct.sales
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

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-4 justify-items-center">
        <KpiCard
          title="Total Sales"
          value={money(t.sales)}
          change={data.change?.sales}
          showChange={Boolean(ct)}
        />
        <KpiCard
          title="Branches with Sales"
          value={`${formatCount(t.branchesWithSales)} / ${formatCount(t.branches)}`}
          subText={
            ct ? `${ct.branchesWithSales} then` : 'of the branches shown'
          }
          color="bg-[#EE7D00]"
        />
        <KpiCard
          title="Average per Branch"
          value={money(t.perBranch)}
          change={data.change?.perBranch}
          showChange={Boolean(ct)}
          color="bg-brand-blue"
        />
        <KpiCard
          title={`Top Branch · ${metric.label}`}
          value={top ? top.name : '-'}
          subText={top ? format(top[metricKey]) : 'no sales'}
          RightBatch={{
            show: Boolean(top),
            batch: () => (
              <FaMedal className="text-2xl m-2" style={{ color: '#E5A800' }} />
            ),
          }}
        />
      </section>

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
                  {p.totals.branchesWithSales} branches selling
                </p>
              </div>
              {winner === p.key && (
                <FaMedal
                  className="text-2xl shrink-0"
                  style={{ color: '#E5A800' }}
                  title="Higher sales"
                />
              )}
            </div>
          ))}
        </section>
      )}

      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex flex-wrap rounded-lg border border-gray-border p-0.5"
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
                {m.label}
              </button>
            ))}
          </div>
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="View"
          >
            {[
              { key: 'table', label: 'Table', Icon: FaTable },
              { key: 'chart', label: 'Chart', Icon: FaChartBar },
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
          <ProductSalesChart
            rows={ranked.map((b) => ({
              name: b.name,
              value: b[metricKey],
              compareValue: b.compare ? b.compare[metricKey] : null,
            }))}
            format={format}
            metricLabel={metric.label}
            periodName={periodName}
            compareName={compareName}
          />
        ) : (
          <div className="max-h-[65vh] overflow-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-shadow10 z-10">
                <tr>
                  <th className={`${th} text-center w-14`}>Rank</th>
                  <th className={`${th} text-left`}>Branch</th>
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>Transactions</th>
                  <th className={`${th} text-right`}>Avg spent</th>
                  <th className={`${th} text-right`}>Sellers</th>
                  <th className={`${th} text-right`}>Trading days</th>
                  <th className={`${th} text-right`}>Per trading day</th>
                  <th className={`${th} text-right`}>Share</th>
                  {ct && (
                    <th className={`${th} text-right`}>
                      {metric.label} vs{' '}
                      <span className="normal-case">{compareName}</span>
                    </th>
                  )}
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {ranked.map((b) => (
                  <tr
                    key={b._id}
                    onClick={() => setOpened(b)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setOpened(b);
                    }}
                    tabIndex={0}
                    title={`See ${b.name}'s trend and sellers`}
                    className={`border-t border-gray-border cursor-pointer hover:bg-gray-shadow10 focus:bg-gray-shadow10 outline-none ${b.transactions ? '' : 'text-text-gray'}`}
                  >
                    <td className={`${td} text-center`}>
                      {b.rank ? <RankBadge rank={b.rank} /> : '-'}
                    </td>
                    <td className={`${td} font-medium text-brand-green`}>
                      {b.name}
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {money(b.sales)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(b.transactions)}
                    </td>
                    <td className={`${td} text-right`}>
                      {b.transactions ? money(b.average) : '-'}
                    </td>
                    <td className={`${td} text-right`}>{b.sellers}</td>
                    <td className={`${td} text-right`}>{b.tradingDays}</td>
                    <td className={`${td} text-right`}>
                      {b.tradingDays ? money(b.perTradingDay) : '-'}
                    </td>
                    <td className={`${td} text-right`}>{b.share}%</td>
                    {ct && (
                      <td className={`${td} text-right`}>
                        <Change
                          value={b.change?.[metricKey]}
                          isNew={b[metricKey] > 0}
                        />
                      </td>
                    )}
                    <td className={`${td} text-text-gray`}>
                      <FaChevronRight className="text-xs" />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-white">
                <tr className="border-t-2 border-gray-border font-semibold">
                  <td className={td} />
                  <td className={td}>Total · {t.branches} branches</td>
                  <td className={`${td} text-right`}>{money(t.sales)}</td>
                  <td className={`${td} text-right`}>
                    {formatCount(t.transactions)}
                  </td>
                  <td className={`${td} text-right`}>{money(t.average)}</td>
                  <td className={td} />
                  <td className={td} />
                  <td className={td} />
                  <td className={`${td} text-right`}>
                    {t.sales > 0 ? '100%' : '0%'}
                  </td>
                  {ct && (
                    <td className={`${td} text-right`}>
                      <Change value={data.change?.[metricKey]} />
                    </td>
                  )}
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="text-xs text-text-gray">
          Trading days are days with at least one sale. Click a branch in the
          table to see its trend and its sellers.
        </p>
      </section>
    </div>
  );
};

export default SalesByBranch;
