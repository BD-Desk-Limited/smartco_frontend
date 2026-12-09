import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchBasketReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import {
  formatChange,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import {
  COMPARE_COLOR,
  PERIOD_COLOR,
} from '../sales-by-products/ProductSalesChart';

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';

/*
  "Basket Analysis" tab: what a sale looks like in the period (the same sales as Total Sales).
  Items and products per sale, how many sales have more than one product, sales by basket size
  (with the average value of each size), and the products most often bought together. Free promo
  items are not part of a basket. Gives the page its branch list, insight and export via onLoaded.
*/
const BasketAnalysis = ({ filters, onLoaded }) => {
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
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchBasketReportService(JSON.parse(requestKey)).then((response) => {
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
  const shownCompare = data?.compareTotals ? compare : null;
  const periodName = rangeLabel(from, to);
  const compareName = shownCompare
    ? rangeLabel(shownCompare.from, shownCompare.to)
    : null;

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const commonest = [...data.buckets].sort((a, b) => b.sales - a.sales)[0];
    const pair = data.pairs[0];
    let insight = `${periodName}: ${formatCount(t.sales)} sale(s), ${t.unitsPerSale} item(s) and ${money(t.averageValue)} per sale on average. ${t.multiProductShare}% of sales had more than one product.`;
    if (commonest?.sales) {
      insight += ` Most sales were ${commonest.label.toLowerCase()} (${commonest.share}%).`;
    }
    if (pair) {
      insight += ` Most often bought together: ${pair.a.name} and ${pair.b.name} (${formatCount(pair.sales)} sales; ${pair.ofA}% of ${pair.a.name} sales).`;
    }
    if (shownCompare && data.change) {
      const c = formatChange(data.change.averageValue);
      if (c) insight += ` Value per sale ${c} against ${compareName}.`;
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
        title: 'Basket Analysis',
        fileName: `basket-analysis_${from}_${to}`,
        metadata: {
          Report: 'Basket Analysis',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchNames,
          Sales: t.sales,
          'Items per sale': t.unitsPerSale,
          'Products per sale': t.productsPerSale,
          'Value per sale': t.averageValue,
          'Sales with more than one product': `${t.multiProductSales} (${t.multiProductShare}%)`,
          'Bought together': data.pairs
            .slice(0, 10)
            .map(
              (p) =>
                `${p.a.name} + ${p.b.name}: ${p.sales} sales (${p.ofA}% of ${p.a.name}, ${p.ofB}% of ${p.b.name})`
            ),
          Figures: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          Generated: new Date().toLocaleString(),
        },
        data: data.buckets.map((b) => ({
          'Basket size': b.label,
          Sales: b.sales,
          'Share of sales (%)': b.share,
          Value: b.value,
          'Value per sale': b.averageValue,
          ...(compareName
            ? {
                [`Sales ${compareName}`]: b.compare?.sales ?? 0,
                [`Share ${compareName} (%)`]: b.compare?.share ?? 0,
              }
            : {}),
        })),
        totals: {
          'Basket size': 'All sales',
          Sales: t.sales,
          'Share of sales (%)': t.sales ? 100 : 0,
          Value: t.value,
          'Value per sale': t.averageValue,
          ...(compareName
            ? {
                [`Sales ${compareName}`]: data.compareTotals.sales,
                [`Share ${compareName} (%)`]: data.compareTotals.sales
                  ? 100
                  : 0,
              }
            : {}),
        },
      },
    });
  }, [
    data,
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

  const t = data.totals;
  const ct = shownCompare ? data.compareTotals : null;
  const ch = shownCompare ? data.change : null;

  return (
    <div
      className={`flex flex-col gap-4 bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <BasisNotice basis={data.basis} money={money} showDiscounts={false} />

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-4 justify-items-center">
        <KpiCard
          title="Value per Sale"
          value={money(t.averageValue)}
          subText={`${formatCount(t.sales)} sales`}
          change={ch?.averageValue}
          showChange={Boolean(ct)}
        />
        <KpiCard
          title="Items per Sale"
          value={String(t.unitsPerSale)}
          subText="units of all products"
          change={ch?.unitsPerSale}
          showChange={Boolean(ct)}
          color="bg-[#EE7D00]"
        />
        <KpiCard
          title="Products per Sale"
          value={String(t.productsPerSale)}
          subText="different products"
          change={ch?.productsPerSale}
          showChange={Boolean(ct)}
          color="bg-brand-blue"
        />
        <KpiCard
          title="More than One Product"
          value={`${t.multiProductShare}%`}
          subText={`${formatCount(t.multiProductSales)} sales`}
          change={ch?.multiProductShare}
          showChange={Boolean(ct)}
        />
      </section>

      {/* sales by basket size */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <h3 className="font-semibold">Sales by basket size</h3>
        {t.sales ? (
          <>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.buckets.map((b) => ({
                    label: b.label,
                    share: b.share,
                    compareShare: b.compare ? b.compare.share : null,
                  }))}
                  margin={{ top: 8, right: 8, bottom: 4, left: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#EAEFF7"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#555' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fontSize: 10, fill: '#757575' }}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                  />
                  <Tooltip formatter={(v, name) => [`${v}% of sales`, name]} />
                  {ct && <Legend verticalAlign="top" height={24} />}
                  <Bar
                    dataKey="share"
                    name={periodName}
                    fill={PERIOD_COLOR}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  {ct && (
                    <Bar
                      dataKey="compareShare"
                      name={compareName}
                      fill={COMPARE_COLOR}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="overflow-x-auto rounded-lg border border-gray-border">
              <table className="w-full text-sm">
                <thead className="bg-gray-shadow10">
                  <tr>
                    <th className={`${th} text-left`}>Basket size</th>
                    <th className={`${th} text-right`}>Sales</th>
                    <th className={`${th} text-right`}>Share</th>
                    <th className={`${th} text-right`}>Value</th>
                    <th className={`${th} text-right`}>Value per sale</th>
                    {ct && (
                      <th className={`${th} text-right`}>
                        Share ·{' '}
                        <span className="normal-case">{compareName}</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.buckets.map((b) => (
                    <tr
                      key={b.key}
                      className={`border-t border-gray-border ${b.sales ? '' : 'text-text-gray'}`}
                    >
                      <td className={td}>{b.label}</td>
                      <td className={`${td} text-right`}>
                        {formatCount(b.sales)}
                      </td>
                      <td className={`${td} text-right`}>{b.share}%</td>
                      <td className={`${td} text-right`}>{money(b.value)}</td>
                      <td className={`${td} text-right font-medium`}>
                        {b.sales ? money(b.averageValue) : '-'}
                      </td>
                      {ct && (
                        <td className={`${td} text-right`}>
                          {b.compare?.share ?? 0}%
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-sm text-text-gray py-8 text-center">
            No sales in this period.
          </p>
        )}
      </section>

      {/* products bought together */}
      <section className="mx-3 sm:mx-5 mb-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <h3 className="font-semibold">Often bought together</h3>
        {data.pairs.length ? (
          <div className="overflow-x-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="bg-gray-shadow10">
                <tr>
                  <th className={`${th} text-left`}>Products</th>
                  <th className={`${th} text-right`}>Sales together</th>
                  <th className={`${th} text-left`}>How often</th>
                </tr>
              </thead>
              <tbody>
                {data.pairs.map((p) => (
                  <tr
                    key={`${p.a._id}-${p.b._id}`}
                    className="border-t border-gray-border"
                  >
                    <td className={td}>
                      <span className="font-medium">{p.a.name}</span>
                      <span className="text-text-gray"> + </span>
                      <span className="font-medium">{p.b.name}</span>
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {formatCount(p.sales)}
                      <span className="block text-xs font-normal text-text-gray">
                        {p.ofAll}% of all sales
                      </span>
                    </td>
                    <td className={`${td} text-xs`}>
                      <span className="block">
                        {p.ofA}% of {p.a.name} sales include {p.b.name}
                      </span>
                      <span className="block text-text-gray">
                        {p.ofB}% of {p.b.name} sales include {p.a.name}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-text-gray py-6 text-center">
            No two products were bought together in more than one sale in this
            period.
          </p>
        )}
        <p className="text-xs text-text-gray">
          Items are units of every product in a sale; products count each
          product once. Pairs bought together only once are left out. Free promo
          items are not part of a basket.
        </p>
      </section>
    </div>
  );
};

export default BasketAnalysis;
