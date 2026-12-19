'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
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
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchMarginForecastService } from '@/services/reportServices';
import { formatCount, formatMoney } from '../../../reportFormat';

/*
  Profit Reports > "Margin forecast" (Premium: 'profit_insights'): next month's sales and gross
  profit, from the last 8 weeks' sales and what the materials cost now
  (controllers/marginForecastController.js). It has no period of its own (noPeriod).
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const SALES = '#2563EB';
const PROFIT = '#16A34A';
const UP = '#16A34A';
const DOWN = '#DC2626';
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const short = (key) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

// a change with its direction, never color alone; `good`: is up good (cost: no)
const Change = ({ value, good = true }) => {
  if (value === null || value === undefined) return '-';
  if (Math.abs(value) < 0.05) return <span className="text-text-gray">0%</span>;
  const up = value > 0;
  return (
    <span>
      <span style={{ color: up === good ? UP : DOWN }} aria-hidden>
        {up ? '▲' : '▼'}{' '}
      </span>
      {up ? '+' : ''}
      {pct(value)}
    </span>
  );
};

const Kpi = ({ label, value, range, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    {range && <span className="text-xs text-text-black">{range}</span>}
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const MarginForecast = ({ filters, onLoaded }) => {
  const { branchIds, taxBasis, discounts } = filters;
  const requestKey = JSON.stringify({ branchIds, taxBasis, discounts });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchMarginForecastService(JSON.parse(requestKey)).then((response) => {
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

  // the chart: a day's sales and profit, week by week; the forecast joins on the last real week
  const chart = useMemo(() => {
    const weeks = data?.weeks || [];
    const lastActual = weeks.filter((w) => w.kind === 'actual').length - 1;
    return weeks.map((w, i) => {
      const point = {
        label: short(w.from),
        from: w.from,
        to: w.to,
        kind: w.kind,
      };
      if (w.kind === 'actual') {
        point.sales = w.sales;
        point.profit = w.profit;
        if (i === lastActual) {
          point.salesForecast = w.sales;
          point.profitForecast = w.profit;
          point.salesBand = [w.sales, w.sales];
          point.profitBand = [w.profit, w.profit];
        }
      } else {
        point.salesForecast = w.sales;
        point.profitForecast = w.profit;
        point.salesBand = [w.low.sales, w.high.sales];
        point.profitBand = [w.low.profit, w.high.profit];
        point.range = w;
      }
      return point;
    });
  }, [data]);

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const r = data.recent;
    const pace = r.perDay.sales * data.month.days;
    let insight = `${data.month.name}: about ${money(t.sales)} in sales (${money(t.low.sales)} to ${money(t.high.sales)}) and ${money(t.profit)} gross profit, a ${pct(t.margin)} margin (the last 4 weeks: ${pct(r.margin)}).`;
    if (pace > 0) {
      const change = ((t.sales - pace) / pace) * 100;
      if (Math.abs(change) >= 1) {
        insight += ` That is ${pct(Math.abs(change))} ${change > 0 ? 'above' : 'below'} the last 4 weeks' pace.`;
      }
    }
    const dearer = data.products
      .filter((p) => p.costChange > 1)
      .sort((a, b) => b.costChange - a.costChange)[0];
    if (dearer) {
      insight += ` ${dearer.name} costs ${pct(dearer.costChange)} more to make at today's batch costs.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Margin forecast',
        fileName: `margin-forecast_${data.month.from}`,
        metadata: {
          Report: 'Margin forecast',
          Month: data.month.name,
          'Learnt from': `${data.history.from} to ${data.history.to}`,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          Method:
            "the last 4 weeks' pace, the usual week's pattern, half of the recent change carried on; costs at the latest batches; other costs at the last 8 weeks' share of sales",
          Range: `about 80% likely: ±${pct(t.spread)}`,
          Sales: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          Generated: new Date().toLocaleString(),
        },
        data: data.products.map((p) => ({
          Product: p.name,
          Category: p.category?.name || '',
          Units: p.units,
          'Trend (%)': p.trend,
          'Price a unit': p.unitPrice,
          'Cost a unit now': p.unitCost,
          'Cost a unit lately': p.costBefore,
          'Cost change (%)': p.costChange ?? '',
          'Margin a unit': p.unitMargin,
          Sales: p.sales,
          'Profit by recipe': p.profit,
        })),
        totals: {
          Product: 'Total',
          Category: '',
          Units: t.units,
          'Trend (%)': '',
          'Price a unit': '',
          'Cost a unit now': '',
          'Cost a unit lately': '',
          'Cost change (%)': '',
          'Margin a unit': '',
          Sales: t.sales,
          'Profit by recipe': t.recipeProfit,
        },
      },
    });
  }, [data, money, branchIds, onLoaded]);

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
  const r = data.recent;
  const a = data.accuracy;
  const pace = r.perDay.sales * data.month.days;
  const paceChange = pace > 0 ? ((t.sales - pace) / pace) * 100 : null;

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <p className="mx-3 sm:mx-5 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black">
        <span className="font-semibold">
          {data.month.name}, from the 8 weeks to {short(data.history.to)}:
        </span>{' '}
        each product at the pace of its last 4 weeks, on its usual days of the
        week, with half of its recent rise or fall carried on. Costs at the
        latest batches; waste, shrinkage and other stock losses at their usual
        share of sales ({pct(t.otherRate)}). The range is about 80% likely.
      </p>

      {data.products.length === 0 ? (
        <p className="text-sm text-text-gray py-10 text-center">
          No sales in the last 8 weeks to forecast from.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
            <Kpi
              label="Sales"
              value={money(t.sales)}
              range={`${money(t.low.sales)} to ${money(t.high.sales)}`}
              note={
                paceChange === null ? (
                  'No recent sales'
                ) : (
                  <>
                    <Change value={paceChange} /> on the last 4 weeks&apos; pace
                  </>
                )
              }
            />
            <Kpi
              label="Gross profit"
              value={money(t.profit)}
              range={`${money(t.low.profit)} to ${money(t.high.profit)}`}
              note={`${money(t.recipeProfit)} by recipe, less ${money(t.otherCosts)} other costs`}
            />
            <Kpi
              label="Profit margin"
              value={pct(t.margin)}
              note={`The last 4 weeks: ${pct(r.margin)}`}
            />
            <Kpi
              label="Cost of sales"
              value={money(t.cost)}
              note={`${pct(t.sales > 0 ? (t.cost / t.sales) * 100 : null)} of sales, at today's batch costs`}
            />
          </section>

          {t.noCostSales > 0 && (
            <p className="mx-3 sm:mx-5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-text-black">
              {money(t.noCostSales)} of the sales are of products with no cost
              recorded yet, so their profit is overstated.
            </p>
          )}

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">A day, week by week</h3>
              <span className="text-xs text-text-gray">
                Solid: what was sold · Dashed: the forecast, its band the range
              </span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={chart}
                  margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => money(v, { compact: true })}
                    width={64}
                  />
                  <ReferenceLine y={0} stroke="#374151" strokeWidth={1.5} />
                  <Tooltip
                    content={({ active, payload }) => {
                      const p = active && payload?.[0]?.payload;
                      if (!p) return null;
                      const forecast = p.kind === 'forecast';
                      const w = p.range;
                      return (
                        <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md">
                          <p className="font-semibold">
                            {short(p.from)} – {short(p.to)}
                            {forecast ? ' (forecast)' : ''}
                          </p>
                          <p>
                            <span style={{ color: SALES }} aria-hidden>
                              ●
                            </span>{' '}
                            Sales a day:{' '}
                            {money(forecast ? p.salesForecast : p.sales)}
                            {forecast &&
                              ` (${money(w.low.sales)} – ${money(w.high.sales)})`}
                          </p>
                          <p>
                            <span style={{ color: PROFIT }} aria-hidden>
                              ■
                            </span>{' '}
                            Gross profit a day:{' '}
                            {money(forecast ? p.profitForecast : p.profit)}
                            {forecast &&
                              ` (${money(w.low.profit)} – ${money(w.high.profit)})`}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 12 }}
                    payload={[
                      {
                        value: 'Sales',
                        type: 'circle',
                        color: SALES,
                        id: 's',
                      },
                      {
                        value: 'Gross profit',
                        type: 'square',
                        color: PROFIT,
                        id: 'p',
                      },
                    ]}
                  />
                  <Area
                    dataKey="salesBand"
                    stroke="none"
                    fill={SALES}
                    fillOpacity={0.12}
                    isAnimationActive={false}
                    activeDot={false}
                  />
                  <Area
                    dataKey="profitBand"
                    stroke="none"
                    fill={PROFIT}
                    fillOpacity={0.12}
                    isAnimationActive={false}
                    activeDot={false}
                  />
                  <Line
                    dataKey="sales"
                    stroke={SALES}
                    strokeWidth={2}
                    dot={{ r: 3, fill: SALES }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="salesForecast"
                    stroke={SALES}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="profit"
                    stroke={PROFIT}
                    strokeWidth={2}
                    dot={{ r: 3, fill: PROFIT, strokeWidth: 0 }}
                    isAnimationActive={false}
                  />
                  <Line
                    dataKey="profitForecast"
                    stroke={PROFIT}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>

          {a && (
            <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-1">
              <h3 className="font-semibold text-sm">How good is it?</h3>
              <p className="text-sm">
                Run the same way for {a.month}, from the 8 weeks before it, it
                said {money(a.forecastSales)} in sales; {money(a.actualSales)}{' '}
                was sold (
                {a.salesError === null
                  ? '-'
                  : `${a.salesError > 0 ? '+' : ''}${pct(a.salesError)}`}
                ). Profit by recipe: {money(a.forecastProfit)} against{' '}
                {money(a.actualProfit)} (
                {a.profitError === null
                  ? '-'
                  : `${a.profitError > 0 ? '+' : ''}${pct(a.profitError)}`}
                ).
              </p>
              <p className="text-xs text-text-gray">
                A new product, a price change or a holiday moves the real
                figures in ways the past can&apos;t show.
              </p>
            </section>
          )}

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-shadow10 text-left">
                <tr>
                  <th className={th}>Product</th>
                  <th className={`${th} text-right`}>Units</th>
                  <th className={`${th} text-right`}>Trend</th>
                  <th className={`${th} text-right`}>Price a unit</th>
                  <th className={`${th} text-right`}>Cost a unit now</th>
                  <th className={`${th} text-right`}>Cost change</th>
                  <th className={`${th} text-right`}>Margin a unit</th>
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>Profit by recipe</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p._id} className="border-t border-gray-border">
                    <td className="px-3 py-2">
                      <p className="font-medium">{p.name}</p>
                      {p.category && (
                        <p className="text-xs text-text-gray">
                          {p.category.name}
                        </p>
                      )}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(p.units)}
                    </td>
                    <td className={`${td} text-right`}>
                      <Change value={p.trend} />
                    </td>
                    <td className={`${td} text-right`}>{money(p.unitPrice)}</td>
                    <td className={`${td} text-right`}>
                      {p.noCost ? (
                        <span className="text-text-gray">No cost yet</span>
                      ) : (
                        money(p.unitCost)
                      )}
                    </td>
                    <td className={`${td} text-right`}>
                      <Change value={p.costChange} good={false} />
                    </td>
                    <td className={`${td} text-right`}>
                      {money(p.unitMargin)}
                    </td>
                    <td className={`${td} text-right`}>{money(p.sales)}</td>
                    <td className={`${td} text-right font-medium`}>
                      {money(p.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-gray-border font-semibold">
                  <td className={td}>Total</td>
                  <td className={`${td} text-right`}>{formatCount(t.units)}</td>
                  <td className={td} colSpan={5} />
                  <td className={`${td} text-right`}>{money(t.sales)}</td>
                  <td className={`${td} text-right`}>
                    {money(t.recipeProfit)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>
        </>
      )}
    </div>
  );
};

export default MarginForecast;
