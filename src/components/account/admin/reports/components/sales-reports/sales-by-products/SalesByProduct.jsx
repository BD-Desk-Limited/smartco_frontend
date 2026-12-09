import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaArrowLeft,
  FaChartBar,
  FaMedal,
  FaSearch,
  FaTable,
  FaTags,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchProductSalesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import BranchMultiSelect from '../../commons/BranchMultiSelect';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import ProductRanking from './ProductRanking';
import ProductSalesChart, {
  COMPARE_COLOR,
  PERIOD_COLOR,
} from './ProductSalesChart';
import ProductSalesTable from './ProductSalesTable';

const METRICS = [
  { key: 'revenue', label: 'Revenue', money: true },
  { key: 'quantity', label: 'Quantity', money: false },
];
const CHART_TOP = 15; // the chart shows the best sellers; the table lists every product

/*
  "Sales by Product" tab: what each product sold in the period, ranked by revenue or quantity.
  Revenue is the till's line value (price + chosen options) before sale-level cash discounts:
  net leaves tax out, gross adds the line's own product tax and its share of VAT. It can differ a
  little from Total Sales, which can add back or take off those discounts. Categories narrow the list; Compare puts another
  period beside it. Gives the page its branch list, insight and export through onLoaded.
  Opened from Sales by Product Category: presetCategoryIds starts it on that category ('none' is
  Uncategorised), and onBack / backLabel show the link back.
*/
const UNCATEGORISED = { _id: 'none', name: 'Uncategorised' };

const SalesByProduct = ({
  filters,
  onLoaded,
  presetCategoryIds = null,
  onBack = null,
  backLabel = 'Back',
}) => {
  const { from, to, branchIds, compare, exclude = null, taxBasis } = filters;
  // units given free as promo rewards: off by default (they count in quantity, never in revenue)
  const [includePromoItems, setIncludePromoItems] = useState(false);
  const [categoryIds, setCategoryIds] = useState(presetCategoryIds || []);
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    compare,
    exclude,
    categoryIds,
    taxBasis,
    includePromoItems,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [metricKey, setMetricKey] = useState('revenue');
  const [view, setView] = useState('chart');
  const [search, setSearch] = useState('');
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchProductSalesReportService(JSON.parse(requestKey)).then((response) => {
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

  // ranked by the chosen metric (then the other one), for this period and for the comparison
  const ranked = useMemo(() => {
    const list = data?.products || [];
    const other = metricKey === 'revenue' ? 'quantity' : 'revenue';
    const byPeriod = [...list]
      .sort((a, b) => b[metricKey] - a[metricKey] || b[other] - a[other])
      .map((p, i) => ({ ...p, rank: i + 1 }));
    const byCompare = shownCompare
      ? list
          .filter((p) => p.compare && p.compare[metricKey] > 0)
          .map((p) => ({ ...p, ...p.compare }))
          .sort((a, b) => b[metricKey] - a[metricKey] || b[other] - a[other])
      : [];
    return { byPeriod, byCompare };
  }, [data, metricKey, shownCompare]);

  const tableRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term
      ? ranked.byPeriod.filter(
          (p) =>
            p.name.toLowerCase().includes(term) ||
            (p.category?.name || '').toLowerCase().includes(term)
        )
      : ranked.byPeriod;
  }, [ranked, search]);

  const chartRows = useMemo(
    () =>
      ranked.byPeriod
        .filter(
          (p) => p[metricKey] > 0 || (p.compare && p.compare[metricKey] > 0)
        )
        .slice(0, CHART_TOP)
        .map((p) => ({
          name: p.name,
          value: p[metricKey],
          compareValue: p.compare ? p.compare[metricKey] : null,
        })),
    [ranked, metricKey]
  );

  // the categories to pick from, with Uncategorised (products without one) last
  const categoryOptions = useMemo(
    () => [...(data?.categories || []), UNCATEGORISED],
    [data]
  );
  const categoryNames = useMemo(
    () =>
      categoryIds.length
        ? categoryOptions
            .filter((c) => categoryIds.includes(c._id))
            .map((c) => c.name)
        : ['All categories'],
    [categoryIds, categoryOptions]
  );

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const top = ranked.byPeriod[0];
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];
    let insight =
      `${periodName}: ${formatCount(t.products)} product(s) sold, ${formatCount(t.quantity)} unit(s) for ${money(t.revenue)}.` +
      (top && top[metricKey] > 0
        ? ` Top by ${metric.label.toLowerCase()}: ${top.name} (${format(top[metricKey])}${t.revenue > 0 && metricKey === 'revenue' ? `, ${top.share}% of revenue` : ''}).`
        : '');
    if (shownCompare && data.change) {
      const c = formatChange(data.change[metricKey]);
      insight += c ? ` ${metric.label} ${c} against ${compareName}.` : '';
      const fresh = data.products.filter(
        (p) => p[metricKey] > 0 && !(p.compare?.[metricKey] > 0)
      ).length;
      const dropped = data.products.filter(
        (p) => !(p[metricKey] > 0) && p.compare?.[metricKey] > 0
      ).length;
      if (fresh) insight += ` ${fresh} sold now but not then.`;
      if (dropped) insight += ` ${dropped} sold then but not now.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Sales by Product',
        fileName: `sales-by-product_${from}_${to}`,
        metadata: {
          Report: 'Sales by Product',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          Categories: categoryNames,
          'Ranked by': metric.label,
          Figures:
            data.basis?.tax === 'net'
              ? 'Net (excluding tax)'
              : "Gross (including each product's own tax and its share of VAT)",
          'Promo items': includePromoItems
            ? 'free units counted in units sold'
            : 'free units not counted',
          Revenue:
            data.basis?.tax === 'net'
              ? 'line value (price + options), excluding tax, before cash discounts on the whole sale'
              : "line value (price + options) plus the product's own tax and its share of VAT, before cash discounts on the whole sale",
          Generated: new Date().toLocaleString(),
        },
        data: ranked.byPeriod.map((p) => ({
          Rank: p.rank,
          Product: p.name,
          Category: p.category?.name || '-',
          Revenue: p.revenue,
          'Units sold': p.quantity,
          'In sales': p.orders,
          'Share of revenue (%)': p.share,
          ...(shownCompare
            ? {
                [`Revenue ${compareName}`]: p.compare?.revenue ?? 0,
                [`Units ${compareName}`]: p.compare?.quantity ?? 0,
              }
            : {}),
        })),
        totals: {
          Rank: '',
          Product: `Total (${t.products} products)`,
          Category: '',
          Revenue: t.revenue,
          'Units sold': t.quantity,
          'In sales': '',
          'Share of revenue (%)': t.revenue > 0 ? 100 : 0,
          ...(shownCompare
            ? {
                [`Revenue ${compareName}`]: data.compareTotals.revenue,
                [`Units ${compareName}`]: data.compareTotals.quantity,
              }
            : {}),
        },
      },
    });
  }, [
    data,
    ranked,
    metricKey,
    metric.label,
    format,
    money,
    shownCompare,
    compareName,
    periodName,
    branchIds,
    categoryNames,
    from,
    to,
    onLoaded,
    includePromoItems,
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
  const winner = ct
    ? t[metricKey] === ct[metricKey]
      ? null
      : t[metricKey] > ct[metricKey]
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

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="mx-3 sm:mx-5 mt-3 self-start flex items-center gap-1 text-sm text-brand-blue hover:underline"
        >
          <FaArrowLeft className="text-xs" /> {backLabel}
        </button>
      )}
      <BasisNotice
        basis={data.basis}
        money={money}
        showDiscounts={false}
        taxNote={
          data.basis?.tax === 'net'
            ? 'excluding tax'
            : "including each product's own tax and its share of VAT"
        }
      />
      {data.basis?.tax !== 'net' && data.totals.linesWithoutTax > 0 && (
        <p className="mx-3 sm:mx-5 -mt-2 text-xs text-text-gray">
          {formatCount(data.totals.linesWithoutTax)} item line(s) from older
          sales have no tax recorded per item yet, so their gross figure leaves
          tax out.
        </p>
      )}

      {/* this tab's own filter, and the metric everything is ranked by */}
      <div className="mx-3 sm:mx-5 mt-3 flex flex-wrap items-center justify-between gap-2">
        <BranchMultiSelect
          branches={categoryOptions}
          value={categoryIds}
          onChange={setCategoryIds}
          allLabel="All categories"
          noun="category"
          plural="categories"
          Icon={FaTags}
          align={'left'}
        />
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
              className={`px-3 py-1.5 rounded-md text-sm ${metricKey === m.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
            >
              By {m.label.toLowerCase()}
            </button>
          ))}
        </div>
        {/* free promo units: counted in units sold (quantity ranking) only when switched on */}
        <label
          className="flex items-center gap-2 text-sm text-text-gray cursor-pointer select-none"
          title="Units given free as promo rewards count in units sold (never in revenue)"
        >
          <input
            type="checkbox"
            checked={includePromoItems}
            onChange={(e) => setIncludePromoItems(e.target.checked)}
            className="h-4 w-4 accent-brand-green"
          />
          Include promo items
          {data.totals.promoQuantity > 0 && (
            <span className="text-xs">
              ({formatCount(data.totals.promoQuantity)} given free)
            </span>
          )}
        </label>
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

      {/* headline figures */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-4 justify-items-center">
        <KpiCard
          title="Total Product(s) Revenue"
          value={money(t.revenue)}
          subText={
            data.basis?.tax === 'net'
              ? 'excluding tax · before any cash discounts'
              : 'including tax · before any cash discounts'
          }
          change={data.change?.revenue}
          showChange={Boolean(shownCompare)}
        />
        <KpiCard
          title="Total product(s) Units"
          value={formatCount(t.quantity)}
          change={data.change?.quantity}
          showChange={Boolean(shownCompare)}
          color="bg-[#EE7D00]"
        />
        <KpiCard
          title="Number of Products Sold"
          value={formatCount(t.products)}
          subText={
            ct ? `${formatCount(ct.products)} then` : 'with at least one sale'
          }
        />
        <KpiCard
          title="Top Product"
          value={
            ranked.byPeriod[0]?.[metricKey] > 0 ? ranked.byPeriod[0].name : '-'
          }
          subText={
            ranked.byPeriod[0]?.[metricKey] > 0
              ? format(ranked.byPeriod[0][metricKey])
              : 'nothing sold'
          }
        />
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
                <p className="text-lg font-semibold">
                  {format(p.totals[metricKey])}
                </p>
                <p className="text-xs text-text-gray">
                  {metricKey === 'revenue'
                    ? `${formatCount(p.totals.quantity)} units`
                    : money(p.totals.revenue)}{' '}
                  · {formatCount(p.totals.products)} products
                </p>
              </div>
              {winner === p.key && (
                <FaMedal
                  className="text-2xl shrink-0"
                  style={{ color: '#E5A800' }}
                  title={`Higher ${metric.label.toLowerCase()}`}
                />
              )}
            </div>
          ))}
        </section>
      )}

      {/* best sellers */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-4">
        <ProductRanking
          title={`Top products by ${metric.label.toLowerCase()}${ct ? ` · ${periodName}` : ''}`}
          products={ranked.byPeriod}
          metric={metric}
          money={money}
          accent={ct ? PERIOD_COLOR : undefined}
        />
        {ct && (
          <ProductRanking
            title={`Top products by ${metric.label.toLowerCase()} · ${compareName}`}
            products={ranked.byCompare}
            metric={metric}
            money={money}
            accent="#5E7A00"
          />
        )}
      </section>

      {/* chart or full table */}
      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">
            {view === 'chart'
              ? `Top ${Math.min(CHART_TOP, chartRows.length)} by ${metric.label.toLowerCase()}`
              : 'Every product'}
          </h3>
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="View"
          >
            {[
              { key: 'chart', label: 'Chart', Icon: FaChartBar },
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

        {view === 'chart' ? (
          chartRows.length ? (
            <ProductSalesChart
              rows={chartRows}
              format={format}
              metricLabel={metric.label}
              periodName={periodName}
              compareName={compareName}
            />
          ) : (
            <p className="text-sm text-text-gray py-8 text-center">
              No products sold in this period.
            </p>
          )
        ) : (
          <>
            <div className="flex items-center gap-2 h-10 rounded-lg border border-gray-border px-3 focus-within:border-brand-blue sm:max-w-xs">
              <FaSearch className="text-text-gray shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products or categories"
                className="w-full bg-transparent outline-none text-sm"
              />
            </div>
            <ProductSalesTable
              rows={tableRows}
              metric={metric}
              money={money}
              comparing={Boolean(shownCompare)}
              periodName={periodName}
              compareName={compareName}
            />
          </>
        )}
        <p className="text-xs text-text-gray">
          Revenue is each product&apos;s value at the till (its price plus the
          options chosen)
          {data.basis?.tax === 'net'
            ? ', excluding tax'
            : ', plus its own product tax and its share of VAT'}
          , before cash discounts on the whole sale (those are not split across
          products), so it can differ slightly from Total Sales.
        </p>
      </section>
    </div>
  );
};

export default SalesByProduct;
