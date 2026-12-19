'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchProductComparisonService } from '@/services/reportServices';
import DateRangeButton from '../../commons/DateRangeButton';
import { sameDatesLastYear } from '../../commons/CompareModal';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  Profit Reports > "Product comparison" (Premium: 'profit_insights'): each product's profit, margin
  and rank in the period against another, and what the change in the ranking did to the margin
  (controllers/productComparisonController.js):
    volume  selling more or less in all, at the old margin
    mix     selling more of the products that earn above the average margin, or of those below it
    rate    each product's own margin moving (its cost or price)
  The three add up to the change in profit. Margins by recipe, as Gross Profit's products.
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const MIX = '#2563EB';
const RATE = '#D97706';
const UP = '#16A34A';
const DOWN = '#DC2626';
const TOP = 10;
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const pts = (v) =>
  `${v > 0 ? '+' : ''}${Number(v || 0).toLocaleString('en', { maximumFractionDigits: 2 })} pts`;

// 'YYYY-MM-DD' moved by n days
const shift = (key, n) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
// the same number of days just before
const periodBefore = ({ from, to }) => {
  const days =
    Math.round(
      (new Date(`${to}T12:00:00Z`) - new Date(`${from}T12:00:00Z`)) / 864e5
    ) + 1;
  return { from: shift(from, -days), to: shift(from, -1) };
};
const MODES = [
  { key: 'before', label: 'The period before' },
  { key: 'year', label: 'Same dates last year' },
  { key: 'custom', label: 'Choose dates' },
];

// up or down, never color alone
const Arrow = ({ value }) => {
  if (!value) return null;
  return (
    <span style={{ color: value > 0 ? UP : DOWN }} aria-hidden>
      {value > 0 ? '▲' : '▼'}{' '}
    </span>
  );
};
const Signed = ({ value, money }) => (
  <span>
    <Arrow value={Math.abs(value) < 0.005 ? 0 : value} />
    {value > 0 ? '+' : value < 0 ? '-' : ''}
    {money(Math.abs(value))}
  </span>
);

const Kpi = ({ label, children, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{children}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const ProductComparison = ({ filters, onLoaded }) => {
  const { from, to, branchIds, taxBasis, discounts } = filters;
  const [mode, setMode] = useState('before');
  const [custom, setCustom] = useState(null);
  const [sortBy, setSortBy] = useState('rank');
  const compare = useMemo(() => {
    if (mode === 'year') return sameDatesLastYear({ from, to });
    if (mode === 'custom' && custom) return custom;
    return periodBefore({ from, to });
  }, [mode, custom, from, to]);
  const requestKey = JSON.stringify({
    from,
    to,
    compare,
    branchIds,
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
    fetchProductComparisonService(JSON.parse(requestKey)).then((response) => {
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
  const compareName = rangeLabel(compare.from, compare.to);

  const rows = useMemo(() => {
    const list = [...(data?.products || [])];
    if (sortBy === 'effect') {
      list.sort((a, b) => Math.abs(b.effectValue) - Math.abs(a.effectValue));
    } else if (sortBy === 'move') {
      list.sort(
        (a, b) =>
          Math.abs(b.rankMove ?? 1e9) - Math.abs(a.rankMove ?? 1e9) ||
          (a.rankNow ?? 1e9) - (b.rankNow ?? 1e9)
      );
    }
    return list;
  }, [data, sortBy]);
  const chart = useMemo(
    () =>
      [...(data?.products || [])]
        .filter(
          (p) => Math.abs(p.effectValue) > 0.005 || Math.abs(p.mixValue) > 0.005
        )
        .sort((a, b) => Math.abs(b.effectValue) - Math.abs(a.effectValue))
        .slice(0, TOP),
    [data]
  );

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const lifted = [...data.products].sort(
      (a, b) => b.effectValue - a.effectValue
    )[0];
    const dragged = [...data.products].sort(
      (a, b) => a.effectValue - b.effectValue
    )[0];
    let insight = `${periodName} against ${compareName}: profit by recipe ${t.profitChange >= 0 ? 'up' : 'down'} ${money(Math.abs(t.profitChange))}, the margin ${pct(t.before.margin)} → ${pct(t.now.margin)}. Selling more or less: ${money(t.volumeValue)}; the product mix: ${money(t.mixValue)}; the products' own margins: ${money(t.rateValue)}.`;
    if (lifted && lifted.effectValue > 0) {
      insight += ` ${lifted.name} lifted the margin most (${pts(lifted.effect)}).`;
    }
    if (dragged && dragged.effectValue < 0) {
      insight += ` ${dragged.name} pulled it down most (${pts(dragged.effect)}).`;
    }
    const row = (p) => ({
      'Rank now': p.rankNow ?? '',
      'Rank before': p.rankBefore ?? '',
      Product: p.name,
      Category: p.category?.name || '',
      'Sales before': p.before?.sales ?? 0,
      'Sales now': p.now?.sales ?? 0,
      'Profit before': p.before?.profit ?? 0,
      'Profit now': p.now?.profit ?? 0,
      'Margin before (%)': p.before?.margin ?? '',
      'Margin now (%)': p.now?.margin ?? '',
      'Share before (%)': p.before?.share ?? 0,
      'Share now (%)': p.now?.share ?? 0,
      'Mix (pts)': p.mix,
      'Own margin (pts)': p.rate,
      'Mix (money)': p.mixValue,
      'Own margin (money)': p.rateValue,
    });
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Product comparison',
        fileName: `product-comparison_${from}_${to}`,
        metadata: {
          Report: 'Product comparison',
          Period: periodName,
          'Compared with': compareName,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          Method:
            "mix: (share now - share before) x (the product's margin before - the margin before); own margin: share now x (its margin now - before); volume: (sales now - before) x the margin before",
          Sales: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts; profit by recipe`,
          Generated: new Date().toLocaleString(),
        },
        data: rows.map(row),
        totals: {
          'Rank now': '',
          'Rank before': '',
          Product: 'Total',
          Category: '',
          'Sales before': t.before.sales,
          'Sales now': t.now.sales,
          'Profit before': t.before.profit,
          'Profit now': t.now.profit,
          'Margin before (%)': t.before.margin ?? '',
          'Margin now (%)': t.now.margin ?? '',
          'Share before (%)': '',
          'Share now (%)': '',
          'Mix (pts)': t.mix,
          'Own margin (pts)': t.rate,
          'Mix (money)': t.mixValue,
          'Own margin (money)': t.rateValue,
        },
      },
    });
  }, [
    data,
    rows,
    money,
    periodName,
    compareName,
    branchIds,
    from,
    to,
    onLoaded,
  ]);

  const segment = (on) =>
    `px-3 py-1.5 rounded-md text-sm ${on ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`;

  const picker = (
    <div className="flex flex-wrap items-center gap-2 px-3 sm:px-5">
      <span className="text-sm text-text-gray">Compare with</span>
      {MODES.map((m) => (
        <button
          key={m.key}
          type="button"
          aria-pressed={mode === m.key}
          onClick={() => {
            setMode(m.key);
            if (m.key === 'custom' && !custom) setCustom(compare);
          }}
          className={segment(mode === m.key)}
        >
          {m.label}
        </button>
      ))}
      {mode === 'custom' ? (
        <DateRangeButton
          value={custom || compare}
          onChange={(range) => setCustom(range)}
          align="left"
        />
      ) : (
        <span className="text-sm font-medium">{compareName}</span>
      )}
    </div>
  );

  if (error && !data) {
    return (
      <div className="flex flex-col gap-4 py-4">
        {picker}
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
  if (!data) return <Spinner />;

  const t = data.totals;

  return (
    <div
      className={`flex flex-col gap-4 bg-white pt-3 pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {picker}
      {error && <ErrorInterface error={error} />}

      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 px-3 sm:px-5">
        <Kpi
          label="Profit by recipe"
          note={`${money(t.before.profit)} before · ${money(t.now.sales)} sales`}
        >
          {money(t.now.profit)}
        </Kpi>
        <Kpi
          label="Margin"
          note={`${pct(t.before.margin)} before · ${pts(t.marginChange)}`}
        >
          <Arrow
            value={Math.abs(t.marginChange) < 0.005 ? 0 : t.marginChange}
          />
          {pct(t.now.margin)}
        </Kpi>
        <Kpi
          label="Selling more or less"
          note={`${pct(t.before.sales > 0 ? ((t.now.sales - t.before.sales) / t.before.sales) * 100 : null)} sales, at the old margin`}
        >
          <Signed value={t.volumeValue} money={money} />
        </Kpi>
        <Kpi
          label="Product mix"
          note={`${pts(t.mix)} of margin · ${formatCount(t.newProducts)} new, ${formatCount(t.goneProducts)} no longer sold`}
        >
          <Signed value={t.mixValue} money={money} />
        </Kpi>
        <Kpi
          label="Products' own margins"
          note={`${pts(t.rate)} of margin: costs and prices`}
        >
          <Signed value={t.rateValue} money={money} />
        </Kpi>
      </section>

      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">
            What moved the margin most, by product
          </h3>
          <span className="text-xs text-text-gray">
            Right of the line: lifted profit · left: took from it
          </span>
        </div>
        {chart.length === 0 ? (
          <p className="text-sm text-text-gray py-8 text-center">
            The products sold in the same proportions at the same margins.
          </p>
        ) : (
          <div className="w-full" style={{ height: 64 + chart.length * 34 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chart}
                layout="vertical"
                stackOffset="sign"
                margin={{ top: 4, right: 16, bottom: 0, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => money(v, { compact: true })}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={150}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) =>
                    v.length > 22 ? `${v.slice(0, 21)}…` : v
                  }
                />
                <ReferenceLine x={0} stroke="#374151" strokeWidth={1.5} />
                <Tooltip
                  cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                  content={({ active, payload }) => {
                    const p = active && payload?.[0]?.payload;
                    if (!p) return null;
                    return (
                      <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md max-w-xs">
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-text-gray">
                          Rank {p.rankBefore ?? 'new'} →{' '}
                          {p.rankNow ?? 'not sold'} · share{' '}
                          {pct(p.before?.share ?? 0)} → {pct(p.now?.share ?? 0)}{' '}
                          · margin {pct(p.before?.margin)} →{' '}
                          {pct(p.now?.margin)}
                        </p>
                        <p>
                          <span style={{ color: MIX }} aria-hidden>
                            ■
                          </span>{' '}
                          Mix: <Signed value={p.mixValue} money={money} /> (
                          {pts(p.mix)})
                        </p>
                        <p>
                          <span style={{ color: RATE }} aria-hidden>
                            ■
                          </span>{' '}
                          Own margin:{' '}
                          <Signed value={p.rateValue} money={money} /> (
                          {pts(p.rate)})
                        </p>
                      </div>
                    );
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar
                  dataKey="mixValue"
                  name="Product mix"
                  stackId="e"
                  fill={MIX}
                  maxBarSize={22}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                />
                <Bar
                  dataKey="rateValue"
                  name="Its own margin"
                  stackId="e"
                  fill={RATE}
                  maxBarSize={22}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-1 px-3 sm:px-5">
        <span className="text-sm text-text-gray mr-1">Order by</span>
        {[
          { key: 'rank', label: 'Rank now' },
          { key: 'move', label: 'Biggest rank moves' },
          { key: 'effect', label: 'Effect on profit' },
        ].map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={sortBy === o.key}
            onClick={() => setSortBy(o.key)}
            className={segment(sortBy === o.key)}
          >
            {o.label}
          </button>
        ))}
      </div>

      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-shadow10 text-left">
            <tr>
              <th className={th}>Rank</th>
              <th className={th}>Product</th>
              <th className={`${th} text-right`}>Profit before</th>
              <th className={`${th} text-right`}>Profit now</th>
              <th className={`${th} text-right`}>Margin</th>
              <th className={`${th} text-right`}>Share of sales</th>
              <th className={`${th} text-right`}>Mix</th>
              <th className={`${th} text-right`}>Own margin</th>
              <th className={`${th} text-right`}>Effect</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={9}
                  className="px-3 py-6 text-center text-text-gray"
                >
                  No sales in either period.
                </td>
              </tr>
            )}
            {rows.map((p) => (
              <tr key={p._id} className="border-t border-gray-border">
                <td className={td}>
                  <span className="font-semibold">{p.rankNow ?? '-'}</span>
                  <span className="text-xs text-text-gray ml-1">
                    {p.rankBefore === null ? (
                      'new'
                    ) : p.rankNow === null ? (
                      `was ${p.rankBefore}`
                    ) : p.rankMove ? (
                      <>
                        <Arrow value={p.rankMove} />
                        {Math.abs(p.rankMove)}
                      </>
                    ) : (
                      '='
                    )}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <p className="font-medium">{p.name}</p>
                  {p.category && (
                    <p className="text-xs text-text-gray">{p.category.name}</p>
                  )}
                </td>
                <td className={`${td} text-right`}>
                  {p.before ? money(p.before.profit) : '-'}
                </td>
                <td className={`${td} text-right`}>
                  {p.now ? money(p.now.profit) : 'Not sold'}
                </td>
                <td className={`${td} text-right`}>
                  {pct(p.before?.margin)} → {pct(p.now?.margin)}
                </td>
                <td className={`${td} text-right`}>
                  {pct(p.before?.share ?? 0)} → {pct(p.now?.share ?? 0)}
                </td>
                <td className={`${td} text-right`}>
                  <Signed value={p.mixValue} money={money} />
                </td>
                <td className={`${td} text-right`}>
                  <Signed value={p.rateValue} money={money} />
                </td>
                <td className={`${td} text-right font-medium`}>
                  {pts(p.effect)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-gray-border font-semibold">
              <td className={td} />
              <td className={td}>Total</td>
              <td className={`${td} text-right`}>{money(t.before.profit)}</td>
              <td className={`${td} text-right`}>{money(t.now.profit)}</td>
              <td className={`${td} text-right`}>
                {pct(t.before.margin)} → {pct(t.now.margin)}
              </td>
              <td className={td} />
              <td className={`${td} text-right`}>
                <Signed value={t.mixValue} money={money} />
              </td>
              <td className={`${td} text-right`}>
                <Signed value={t.rateValue} money={money} />
              </td>
              <td className={`${td} text-right`}>{pts(t.marginChange)}</td>
            </tr>
          </tfoot>
        </table>
        <p className="px-3 py-2 text-xs text-text-gray">
          Mix: selling more of a product that earns above the old average margin
          lifts the margin, more of one below it drags it down. Own margin: the
          product&apos;s cost or price moved. Effect: the two together, in
          points of margin; with {money(t.volumeValue)} from selling more or
          less, they make the {money(t.profitChange)} change in profit.
        </p>
      </section>
    </div>
  );
};

export default ProductComparison;
