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
import { fetchCategorySalesReportService } from '@/services/reportServices';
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
import SalesByProduct from '../sales-by-products/SalesByProduct';

const METRICS = [
  { key: 'revenue', label: 'Revenue', money: true },
  { key: 'quantity', label: 'Quantity', money: false },
];

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const pctChange = (a, b) =>
  b ? Math.round(((a - b) / Math.abs(b)) * 1000) / 10 : null;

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
  "Sales by Product Category" tab: Sales by Product added up by each product's category (its
  category today: sales do not record the category at the time), ranked by revenue or quantity.
  Gross/Net and "Include promo items" work as on Sales by Product. Clicking a category opens Sales
  by Product for it. Gives the page its branch list, insight and export through onLoaded.
*/
const SalesByCategory = ({ filters, onLoaded }) => {
  const { from, to, branchIds, compare, exclude = null, taxBasis } = filters;
  const [includePromoItems, setIncludePromoItems] = useState(false);
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    compare,
    exclude,
    taxBasis,
    includePromoItems,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [metricKey, setMetricKey] = useState('revenue');
  const [view, setView] = useState('chart');
  const [opened, setOpened] = useState(null); // the category whose products are shown
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchCategorySalesReportService(JSON.parse(requestKey)).then((response) => {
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

  const ranked = useMemo(() => {
    const other = metricKey === 'revenue' ? 'quantity' : 'revenue';
    return [...(data?.categories || [])]
      .sort((a, b) => b[metricKey] - a[metricKey] || b[other] - a[other])
      .map((c, i) => ({ ...c, rank: c[metricKey] > 0 ? i + 1 : null }));
  }, [data, metricKey]);

  // insight and export for the page (the opened category's products give their own)
  useEffect(() => {
    if (!data || opened) return;
    const t = data.totals;
    const top = ranked[0];
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];
    let insight = `${periodName}: ${formatCount(t.categories)} categor${t.categories === 1 ? 'y' : 'ies'} sold ${formatCount(t.quantity)} unit(s) for ${money(t.revenue)}.`;
    if (top && top[metricKey] > 0) {
      insight += ` Top by ${metric.label.toLowerCase()}: ${top.name} (${format(top[metricKey])}, ${top.share}% of revenue${top.top ? `, led by ${top.top.name}` : ''}).`;
    }
    if (shownCompare && data.change) {
      const c = formatChange(data.change[metricKey]);
      if (c) insight += ` ${metric.label} ${c} against ${compareName}.`;
      const moves = data.categories
        .map((x) => ({
          x,
          v: pctChange(x[metricKey], x.compare?.[metricKey] || 0),
        }))
        .filter((m) => m.v !== null)
        .sort((a, b) => b.v - a.v);
      if (moves[0]?.v > 0) {
        insight += ` Biggest rise: ${moves[0].x.name} (${formatChange(moves[0].v)}).`;
      }
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Sales by Product Category',
        fileName: `sales-by-category_${from}_${to}`,
        metadata: {
          Report: 'Sales by Product Category',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          'Ranked by': metric.label,
          Figures:
            data.basis?.tax === 'net'
              ? 'Net (excluding tax)'
              : "Gross (including each product's own tax and its share of VAT)",
          'Promo items': includePromoItems
            ? 'free units counted in units sold'
            : 'free units not counted',
          Revenue:
            'line value of the products in each category, before cash discounts on the whole sale',
          Category: "each product's category today",
          Generated: new Date().toLocaleString(),
        },
        data: ranked.map((c) => ({
          Rank: c.rank ?? '',
          Category: c.name,
          Revenue: c.revenue,
          'Units sold': c.quantity,
          'Products sold': c.products,
          'Share of revenue (%)': c.share,
          'Top product': c.top?.name || '',
          ...(shownCompare
            ? {
                [`Revenue ${compareName}`]: c.compare?.revenue ?? 0,
                [`Units ${compareName}`]: c.compare?.quantity ?? 0,
              }
            : {}),
        })),
        totals: {
          Rank: '',
          Category: `Total (${t.categories} categories)`,
          Revenue: t.revenue,
          'Units sold': t.quantity,
          'Products sold': t.products,
          'Share of revenue (%)': t.revenue > 0 ? 100 : 0,
          'Top product': '',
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
    includePromoItems,
    from,
    to,
    onLoaded,
  ]);

  if (opened) {
    return (
      <SalesByProduct
        key={opened._id}
        filters={filters}
        onLoaded={onLoaded}
        presetCategoryIds={[opened._id]}
        onBack={() => setOpened(null)}
        backLabel="All categories"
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
  const top = ranked[0]?.[metricKey] > 0 ? ranked[0] : null;
  const winner =
    ct && t[metricKey] !== ct[metricKey]
      ? t[metricKey] > ct[metricKey]
        ? 'period'
        : 'compare'
      : null;
  const chartRows = ranked
    .filter((c) => c[metricKey] > 0 || c.compare?.[metricKey] > 0)
    .map((c) => ({
      name: c.name,
      value: c[metricKey],
      compareValue: c.compare ? c.compare[metricKey] : null,
    }));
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
      {data.basis?.tax !== 'net' && t.linesWithoutTax > 0 && (
        <p className="mx-3 sm:mx-5 -mt-2 text-xs text-text-gray">
          {formatCount(t.linesWithoutTax)} item line(s) from older sales have no
          tax recorded per item yet, so their gross figure leaves tax out.
        </p>
      )}

      <div className="mx-3 sm:mx-5 flex flex-wrap items-center justify-between gap-2">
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
          {t.promoQuantity > 0 && (
            <span className="text-xs">
              ({formatCount(t.promoQuantity)} given free)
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

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-4 justify-items-center">
        <KpiCard
          title="Total Category Revenue"
          value={money(t.revenue)}
          subText={
            data.basis?.tax === 'net'
              ? 'excluding tax · before any cash discounts'
              : 'including tax · before any cash discounts'
          }
          change={data.change?.revenue}
          showChange={Boolean(ct)}
        />
        <KpiCard
          title="Total Units"
          value={formatCount(t.quantity)}
          change={data.change?.quantity}
          showChange={Boolean(ct)}
          color="bg-[#EE7D00]"
        />
        <KpiCard
          title="Categories Sold"
          value={formatCount(t.categories)}
          subText={
            ct
              ? `${formatCount(ct.categories)} then`
              : `${formatCount(t.products)} products`
          }
        />
        <KpiCard
          title="Top Category"
          value={top ? top.name : '-'}
          subText={top ? format(top[metricKey]) : 'nothing sold'}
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
                <p className="text-lg font-semibold">
                  {format(p.totals[metricKey])}
                </p>
                <p className="text-xs text-text-gray">
                  {metricKey === 'revenue'
                    ? `${formatCount(p.totals.quantity)} units`
                    : money(p.totals.revenue)}{' '}
                  · {formatCount(p.totals.categories)} categories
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

      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">
            Categories by {metric.label.toLowerCase()}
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
                className={segment(view === v.key, 'bg-brand-blue')}
              >
                <v.Icon className="text-xs" /> {v.label}
              </button>
            ))}
          </div>
        </div>

        {!chartRows.length ? (
          <p className="text-sm text-text-gray py-8 text-center">
            No products sold in this period.
          </p>
        ) : view === 'chart' ? (
          <ProductSalesChart
            rows={chartRows}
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
                  <th className={`${th} text-left`}>Category</th>
                  <th className={`${th} text-right`}>Revenue</th>
                  <th className={`${th} text-right`}>Units</th>
                  <th className={`${th} text-right`}>Products</th>
                  <th className={`${th} text-right`}>Share</th>
                  <th className={`${th} text-left`}>Top product</th>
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
                {ranked.map((c) => (
                  <tr
                    key={c._id}
                    onClick={() => setOpened(c)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setOpened(c);
                    }}
                    tabIndex={0}
                    title={`See the products in ${c.name}`}
                    className={`border-t border-gray-border cursor-pointer hover:bg-gray-shadow10 focus:bg-gray-shadow10 outline-none ${c[metricKey] > 0 ? '' : 'text-text-gray'}`}
                  >
                    <td className={`${td} text-center`}>
                      {c.rank ? <RankBadge rank={c.rank} /> : '-'}
                    </td>
                    <td className={`${td} font-medium text-brand-green`}>
                      {c.name}
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {money(c.revenue)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(c.quantity)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(c.products)}
                    </td>
                    <td className={`${td} text-right`}>{c.share}%</td>
                    <td
                      className={`${td} text-text-gray truncate max-w-[180px]`}
                    >
                      {c.top?.name || '-'}
                    </td>
                    {ct && (
                      <td className={`${td} text-right`}>
                        <Change
                          value={pctChange(
                            c[metricKey],
                            c.compare?.[metricKey] || 0
                          )}
                          isNew={c[metricKey] > 0}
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
                  <td className={td}>Total · {t.categories} categories</td>
                  <td className={`${td} text-right`}>{money(t.revenue)}</td>
                  <td className={`${td} text-right`}>
                    {formatCount(t.quantity)}
                  </td>
                  <td className={`${td} text-right`}>
                    {formatCount(t.products)}
                  </td>
                  <td className={`${td} text-right`}>
                    {t.revenue > 0 ? '100%' : '0%'}
                  </td>
                  <td className={td} />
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
          Each product counts under its category today (sales do not record the
          category at the time). Revenue is the products&apos; value at the
          till, before cash discounts on the whole sale, so it can differ
          slightly from Total Sales. Click a category in the table to see its
          products.
        </p>
      </section>
    </div>
  );
};

export default SalesByCategory;
