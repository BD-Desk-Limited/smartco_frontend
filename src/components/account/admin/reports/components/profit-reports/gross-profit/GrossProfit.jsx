'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FaExclamationTriangle } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchGrossProfitReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import {
  bucketLabel,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';

/*
  Profit Reports > "Gross Profit" (every plan): sales less everything the stock cost in the period,
  by product, category or branch, and over time (controllers/profitReportController.js).
    Sales        on the toolbar's basis (Net by default, after cash discounts)
    Cost         cost of sales by the recipes: what each sale used, with what production made at its
                 recipe cost; free reward items are a cost too (their own row)
    Other costs  what the stock lost on top: production losses, waste, shrinkage (stock takes) and
                 packaging (stock takes: over-used less not handed out, a saving when negative),
                 each its own row under the products
    Profit       sales - cost - other costs: the real gross profit (= sales - (opening stock + in -
                 out - closing stock)); products are on the recipe cost, before the losses
    Margin       profit / sales
  Never counted as pure profit without saying so: lines whose materials had no cost yet ("no cost
  recorded") and stock sold before it came in, at its last known cost until a purchase settles it
  ("provisional"). Running expenses (rent, wages) are not recorded, so this is gross profit only.
*/
const VIEWS = [
  { key: 'products', label: 'Products' },
  { key: 'categories', label: 'Categories' },
  { key: 'branches', label: 'Branches' },
];
const SORTS = [
  { key: 'profit', label: 'Most profit' },
  { key: 'margin', label: 'Lowest margin' },
  { key: 'sales', label: 'Most sales' },
];
const PROFIT_COLOR = '#16A34A';
const COST_COLOR = '#F59E0B';
const OTHER_COLOR = '#DC2626';
// what the stock lost besides the cost of sales: a row each under the products (and categories)
const LOSS_ROWS = [
  {
    key: 'production',
    name: 'Production losses',
    note: 'wasted, or used beyond the recipe, in what was sold',
  },
  { key: 'waste', name: 'Waste', note: 'approved waste entries' },
  {
    key: 'shrinkage',
    name: 'Shrinkage',
    note: 'stock takes: missing less found over (packaging aside)',
  },
  {
    key: 'packaging',
    name: 'Packaging (stock takes)',
    note: 'over-used less not handed out; a negative cost is a saving',
  },
];
const MARGIN_COLOR = '#2563EB';

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const marginTone = (v) =>
  v === null || v === undefined
    ? 'text-text-gray'
    : v < 0
      ? 'text-error'
      : v < 20
        ? 'text-amber-600'
        : 'text-green-700';

const GrossProfit = ({ filters, onLoaded }) => {
  const { from, to, branchIds, taxBasis, discounts } = filters;
  const shifts = filters.exclude?.shifts || null; // the Shift filter (Pro)
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    taxBasis,
    discounts,
    shifts,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [view, setView] = useState('products');
  const [sortKey, setSortKey] = useState('profit');
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchGrossProfitReportService(JSON.parse(requestKey)).then((response) => {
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
  const periodName = rangeLabel(from, to);
  const viewLabel = VIEWS.find((v) => v.key === view)?.label || 'Products';

  const rows = useMemo(() => {
    const list = [...(data?.[view] || [])];
    const by = {
      profit: (a, b) => b.profit - a.profit,
      // lowest first; rows with no sales (no margin) last
      margin: (a, b) => (a.margin ?? Infinity) - (b.margin ?? Infinity),
      sales: (a, b) => b.sales - a.sales,
    }[sortKey];
    return list.sort((a, b) => by(a, b) || b.sales - a.sales);
  }, [data, view, sortKey]);

  // costs with no sales, a row each under the products and categories: free reward items, then
  // what the stock lost (production, waste, shrinkage, packaging)
  const totals = data?.totals;
  const extraRows = useMemo(() => {
    if (!totals || view === 'branches') return [];
    const row = (key, name, note, cost) => ({
      _id: key,
      name,
      note,
      quantity: null,
      sales: 0,
      cost,
      profit: -cost,
      margin: null,
      share: null,
      extra: true,
    });
    return [
      ...(totals.rewardCost > 0
        ? [
            row(
              'rewards',
              'Free reward items',
              'given free with rewards: a cost with no sales',
              totals.rewardCost
            ),
          ]
        : []),
      ...LOSS_ROWS.filter((l) => Math.abs(totals[l.key] || 0) >= 0.005).map(
        (l) => row(l.key, l.name, l.note, totals[l.key])
      ),
    ];
  }, [totals, view]);

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];
    const best = [...data.products].sort((a, b) => b.profit - a.profit)[0];
    const thin = [...data.products]
      .filter((p) => p.sales > 0 && p.margin !== null)
      .sort((a, b) => a.margin - b.margin)[0];
    let insight = `${periodName}: ${money(t.sales)} of sales cost ${money(t.cost)} by the recipes`;
    insight +=
      Math.abs(t.otherCosts) >= 0.005
        ? `, and the stock lost ${money(t.otherCosts)} more (production ${money(t.production)}, waste ${money(t.waste)}, shrinkage ${money(t.shrinkage)}, packaging ${money(t.packaging)}): a gross profit of ${money(t.profit)} (${pct(t.margin)} margin).`
        : `: a gross profit of ${money(t.profit)} (${pct(t.margin)} margin).`;
    if (best?.profit > 0)
      insight += ` Most profit: ${best.name} (${money(best.profit)}).`;
    if (thin && thin !== best)
      insight += ` Thinnest margin: ${thin.name} (${pct(thin.margin)}).`;
    if (t.noCostSales > 0)
      insight += ` ${money(t.noCostSales)} of sales had no cost recorded, so the profit is overstated by up to their cost.`;
    const nameColumn = viewLabel.replace(/s$/, '').replace(/ie$/, 'y');
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: `Gross Profit by ${nameColumn.toLowerCase()}`,
        fileName: `gross-profit-${view}_${from}_${to}`,
        metadata: {
          Report: `Gross Profit by ${nameColumn.toLowerCase()}`,
          Period: periodName,
          Branches: branchNames,
          Sales: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          Cost: "cost of sales by the recipes, at the batches' cost; free reward items included",
          'Other costs': `${money(t.otherCosts)} (production losses ${money(t.production)}, waste ${money(t.waste)}, shrinkage ${money(t.shrinkage)}, packaging ${money(t.packaging)})`,
          'No cost recorded': money(t.noCostSales),
          'Provisional cost': money(t.provisionalCost),
          Generated: new Date().toLocaleString(),
        },
        data: [...rows, ...extraRows].map((r) => ({
          [nameColumn]: r.name,
          ...(view === 'products' ? { Category: r.category?.name || '' } : {}),
          ...(view === 'branches' ? {} : { Units: r.quantity ?? '' }),
          Sales: r.sales,
          Cost: r.cost,
          ...(view === 'branches' ? { 'Other costs': r.otherCosts } : {}),
          'Gross profit': r.profit,
          'Margin (%)': r.margin ?? '',
          'Share of profit (%)': r.share ?? '',
          'No cost recorded (sales)': r.noCostSales ?? '',
          'Provisional cost': r.provisionalCost ?? '',
        })),
        totals: {
          [nameColumn]: 'Total',
          ...(view === 'products' ? { Category: '' } : {}),
          ...(view === 'branches' ? {} : { Units: t.quantity }),
          Sales: t.sales,
          ...(view === 'branches'
            ? { Cost: t.cost, 'Other costs': t.otherCosts }
            : { Cost: r2(t.cost + t.otherCosts) }),
          'Gross profit': t.profit,
          'Margin (%)': t.margin ?? '',
          'Share of profit (%)': view === 'branches' && t.profit > 0 ? 100 : '',
          'No cost recorded (sales)': t.noCostSales,
          'Provisional cost': t.provisionalCost,
        },
      },
    });
  }, [
    data,
    rows,
    extraRows,
    view,
    viewLabel,
    money,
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

  const t = data.totals;
  const net = data.basis?.tax === 'net';
  const afterDiscounts = data.basis?.discounts === 'exclude';
  const chart = data.trend.buckets.map((b) => ({
    ...b,
    label: bucketLabel(b.key),
  }));
  const hasSales = t.orders > 0;
  const segment = (on, color = 'bg-brand-green') =>
    `px-3 py-1.5 rounded-md text-sm ${on ? `${color} text-white` : 'text-text-gray hover:bg-gray-shadow10'}`;

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      {data.shiftFilter && (
        <p className="mx-3 sm:mx-5 rounded-lg border border-brand-blue/30 bg-blue-50 px-3 py-2 text-xs text-text-black">
          <span className="font-semibold">Chosen shifts only:</span> their
          sales, and the waste and production recorded on them. Stock takes are
          not made on a shift, so the shrinkage and packaging rows are left out;
          the Shift Variances report has what shift counts found.
        </p>
      )}
      <BasisNotice
        basis={data.basis}
        money={money}
        showDiscounts={false}
        taxNote={`${net ? 'sales excluding tax' : "sales including each product's own tax and its share of VAT"}, ${afterDiscounts ? 'after' : 'before'} cash discounts. Cost of sales by the recipes; other costs: what the stock lost on top. All at the batches' cost.`}
      />

      {(t.noCostSales > 0 || t.provisionalCost > 0) && (
        <div className="mx-3 sm:mx-5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-text-black flex gap-2">
          <FaExclamationTriangle className="text-amber-600 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-0.5">
            {t.noCostSales > 0 && (
              <p>
                <span className="font-semibold">No cost recorded</span> for{' '}
                {formatCount(t.noCostQuantity)} unit(s) sold (
                {money(t.noCostSales)} of sales): their materials had no
                purchase cost yet. Their profit is overstated until a purchase
                is recorded.
              </p>
            )}
            {t.provisionalCost > 0 && (
              <p>
                <span className="font-semibold">Provisional</span>:{' '}
                {money(t.provisionalCost)} of the cost is stock sold before it
                came in, at its last known cost. It is corrected when the
                purchase is recorded.
              </p>
            )}
          </div>
        </div>
      )}
      {!net && t.linesWithoutTax > 0 && (
        <p className="mx-3 sm:mx-5 -mt-2 text-xs text-text-gray">
          {formatCount(t.linesWithoutTax)} item line(s) from older sales have no
          tax recorded per item, so their gross figure leaves tax out.
        </p>
      )}

      <section className="flex flex-wrap justify-center gap-3 px-3 sm:px-4">
        <KpiCard
          title="Sales"
          value={money(t.sales)}
          subText={`${formatCount(t.orders)} sale(s) · ${net ? 'excl.' : 'incl.'} tax`}
        />
        <KpiCard
          title="Cost of Sales"
          value={money(t.cost)}
          subText={
            t.rewardCost > 0
              ? `by recipe · incl. ${money(t.rewardCost)} of free reward items`
              : 'by recipe, at the batches’ cost'
          }
          color="bg-[#EE7D00]"
        />
        <KpiCard
          title="Other Costs"
          value={money(t.otherCosts)}
          subText={`production ${money(t.production, { compact: true })} · waste ${money(t.waste, { compact: true })} · shrinkage ${money(t.shrinkage, { compact: true })} · packaging ${money(t.packaging, { compact: true })}`}
          color="bg-[#DC2626]"
        />
        <KpiCard
          title="Gross Profit"
          value={money(t.profit)}
          subText="sales - cost of sales - other costs"
        />
        <KpiCard
          title="Profit Margin"
          value={pct(t.margin)}
          subText={`gross profit as a share of sales · ${pct(t.recipeMargin)} by recipe`}
          color="bg-brand-blue"
        />
      </section>

      {/* over time */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-2">
        <h3 className="font-semibold">
          {data.trend.granularity === 'day'
            ? 'Daily'
            : data.trend.granularity === 'month'
              ? 'Monthly'
              : 'Yearly'}{' '}
          profit
        </h3>
        {!hasSales ? (
          <p className="text-sm text-text-gray py-8 text-center">
            No sales in this period.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chart}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="money"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => money(v, { compact: true })}
                  width={64}
                />
                <YAxis
                  yAxisId="pct"
                  orientation="right"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                  width={44}
                />
                {/* the zero line: above it is profit, below it a loss */}
                <ReferenceLine
                  yAxisId="money"
                  y={0}
                  stroke="#374151"
                  strokeWidth={1.5}
                />
                <Tooltip
                  formatter={(value, name) =>
                    name === 'Margin' ? pct(value) : money(value)
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  yAxisId="money"
                  dataKey="profit"
                  name="Gross profit"
                  fill={PROFIT_COLOR}
                  stackId="s"
                />
                <Bar
                  yAxisId="money"
                  dataKey="cost"
                  name="Cost of sales"
                  fill={COST_COLOR}
                  stackId="s"
                />
                <Bar
                  yAxisId="money"
                  dataKey="otherCosts"
                  name="Other costs"
                  fill={OTHER_COLOR}
                  stackId="s"
                />
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="margin"
                  name="Margin"
                  stroke={MARGIN_COLOR}
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="text-xs text-text-gray">
          Each bar is the period&apos;s sales: the cost of sales, other costs
          (on the day they were recorded or counted) and the profit left.
        </p>
      </section>

      {/* by product / category / branch */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="Group by"
          >
            {VIEWS.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setView(v.key)}
                aria-pressed={view === v.key}
                className={segment(view === v.key)}
              >
                {v.label}
              </button>
            ))}
          </div>
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="Sort"
          >
            {SORTS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSortKey(s.key)}
                aria-pressed={sortKey === s.key}
                className={segment(sortKey === s.key, 'bg-brand-blue')}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {!rows.length ? (
          <p className="text-sm text-text-gray py-8 text-center">
            Nothing sold in this period.
          </p>
        ) : (
          <div className="max-h-[65vh] overflow-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-shadow10 z-10">
                <tr>
                  <th className={`${th} text-left`}>
                    {viewLabel.replace(/s$/, '').replace(/ie$/, 'y')}
                  </th>
                  {view !== 'branches' && (
                    <th className={`${th} text-right`}>Units</th>
                  )}
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>
                    {view === 'branches' ? 'Cost of sales' : 'Cost'}
                  </th>
                  {view === 'branches' && (
                    <th className={`${th} text-right`}>Other costs</th>
                  )}
                  <th className={`${th} text-right`}>Gross profit</th>
                  <th className={`${th} text-right`}>Margin</th>
                  <th className={`${th} text-right`}>Share</th>
                </tr>
              </thead>
              <tbody>
                {[...rows, ...extraRows].map((r) => (
                  <tr
                    key={r._id || r.name}
                    className={`border-t border-gray-border align-top ${r.extra ? 'bg-gray-shadow10' : ''}`}
                  >
                    <td className={`${td} max-w-[260px]`}>
                      <span className="font-medium truncate block">
                        {r.name}
                      </span>
                      {view === 'products' && r.category && (
                        <span className="block text-[11px] text-text-gray">
                          {r.category.name}
                        </span>
                      )}
                      {r.extra && (
                        <span className="block text-[11px] text-text-gray whitespace-normal">
                          {r.note}
                        </span>
                      )}
                      {r.noCostSales > 0 && (
                        <span
                          className="block text-[11px] text-amber-700"
                          title="Its materials had no purchase cost yet"
                        >
                          no cost recorded on {formatCount(r.noCostQuantity)}{' '}
                          unit(s)
                        </span>
                      )}
                      {r.provisionalCost > 0 && (
                        <span
                          className="block text-[11px] text-amber-700"
                          title="Stock sold before it came in, at its last known cost"
                        >
                          {money(r.provisionalCost)} of cost provisional
                        </span>
                      )}
                    </td>
                    {view !== 'branches' && (
                      <td className={`${td} text-right`}>
                        {r.quantity === null ? '-' : formatCount(r.quantity)}
                      </td>
                    )}
                    <td className={`${td} text-right`}>{money(r.sales)}</td>
                    <td className={`${td} text-right`}>{money(r.cost)}</td>
                    {view === 'branches' && (
                      <td className={`${td} text-right`}>
                        {money(r.otherCosts)}
                      </td>
                    )}
                    <td
                      className={`${td} text-right font-semibold ${r.profit < 0 ? 'text-error' : ''}`}
                    >
                      {money(r.profit)}
                    </td>
                    <td
                      className={`${td} text-right font-semibold ${marginTone(r.margin)}`}
                    >
                      {pct(r.margin)}
                    </td>
                    <td className={`${td} text-right text-text-gray`}>
                      {pct(r.share)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="sticky bottom-0 bg-white">
                <tr className="border-t-2 border-gray-border font-semibold">
                  <td className={td}>Total</td>
                  {view !== 'branches' && (
                    <td className={`${td} text-right`}>
                      {formatCount(t.quantity)}
                    </td>
                  )}
                  <td className={`${td} text-right`}>{money(t.sales)}</td>
                  {view === 'branches' ? (
                    <>
                      <td className={`${td} text-right`}>{money(t.cost)}</td>
                      <td className={`${td} text-right`}>
                        {money(t.otherCosts)}
                      </td>
                    </>
                  ) : (
                    <td className={`${td} text-right`}>
                      {money(t.cost + t.otherCosts)}
                    </td>
                  )}
                  <td className={`${td} text-right`}>{money(t.profit)}</td>
                  <td className={`${td} text-right ${marginTone(t.margin)}`}>
                    {pct(t.margin)}
                  </td>
                  <td className={`${td} text-right`}>
                    {view === 'branches' && t.profit > 0 ? '100%' : '-'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="text-xs text-text-gray">
          {view === 'branches'
            ? 'Each branch carries its own production losses, waste, shrinkage and packaging.'
            : 'Products are on the cost by recipe, shared across a sale by what each used at the time of sale; their share is of the products’ profit. What the stock lost is on its own rows, because it belongs to materials, not products.'}
          Products count under their category today. Running expenses (rent,
          wages) are not recorded, so this is gross profit.
        </p>
      </section>
    </div>
  );
};

export default GrossProfit;
