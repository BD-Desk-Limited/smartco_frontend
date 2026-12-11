'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { fetchRewardsProfitService } from '@/services/reportServices';
import {
  bucketLabel,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';

/*
  Profit Reports > "Rewards & Discounts" (Pro: 'profit_reports'): what cash rewards and free items
  really cost (free items at the stock they took, not their price), the margin with and without
  them, and whether the customers who got them came back (controllers/rewardsProfitController.js).
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const DISCOUNT = '#2563EB';
const FREE = '#D97706';
const UP = '#16A34A';
const DOWN = '#DC2626';
const TABS = [
  { key: 'promos', label: 'Promos' },
  { key: 'branches', label: 'Branches' },
  { key: 'sellers', label: 'Staff' },
];
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;

const Kpi = ({ label, value, note, tone }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">
      {tone && (
        <span style={{ color: tone }} aria-hidden>
          ■{' '}
        </span>
      )}
      {value}
    </span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const RewardsCost = ({ filters, onLoaded }) => {
  const { from, to, branchIds } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [tab, setTab] = useState('promos');
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchRewardsProfitService(JSON.parse(requestKey)).then((response) => {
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
  const chart = useMemo(
    () =>
      (data?.trend?.buckets || []).map((b) => ({
        ...b,
        label: bucketLabel(b.key),
      })),
    [data]
  );

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const l = data.loyalty;
    let insight = `${periodName}: rewards cost ${money(t.cost)} (${pct(t.costShare)} of sales): ${money(t.discounts)} in discounts and ${money(t.freeItemsCost)} in free items (${money(t.freeItemsValue)} at shelf price). Margin ${pct(t.margin)}, against ${pct(t.marginWithout)} without them.`;
    if (l.rewarded.customers && l.others.customers) {
      insight += ` ${pct(l.rewarded.rate)} of customers who used a reward came back within ${l.days} days, against ${pct(l.others.rate)} of the others.`;
    }
    const best = data.promos
      .filter((p) => p.payback !== null && p.cost > 0)
      .sort((a, b) => b.payback - a.payback)[0];
    if (best) {
      insight += ` Best payback: ${best.name}, about ${best.payback}× its cost in profit from return visits.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Rewards and discounts',
        fileName: `rewards-and-discounts_${from}_${to}`,
        metadata: {
          Report: 'Rewards and discounts',
          Period: periodName,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          Cost: 'discounts before tax; free items at what their stock cost',
          'Came back': `bought again within ${l.days} days of first using a reward (others: of their first visit), up to ${new Date(l.until).toLocaleDateString()}`,
          Payback: `return visits' sales at the period's margin (${pct(l.margin)}), divided by the promo's cost`,
          Generated: new Date().toLocaleString(),
        },
        data: data.promos.map((p) => ({
          Promo: p.name,
          Type: p.type === 'cash' ? 'Discount' : 'Free items',
          Uses: p.uses,
          Customers: p.customers,
          Discounts: p.discounts,
          'Free items cost': p.freeItemsCost,
          'Free items shelf value': p.freeItemsValue,
          Cost: p.cost,
          'Came back': p.cameBack,
          'Came back (%)': p.cameBackRate ?? '',
          'Return sales': p.returnSales,
          'Return profit (about)': p.returnProfit,
          'Payback (x)': p.payback ?? '',
        })),
        totals: {
          Promo: 'Total',
          Type: '',
          Uses: t.uses,
          Customers: '',
          Discounts: t.discounts,
          'Free items cost': t.freeItemsCost,
          'Free items shelf value': t.freeItemsValue,
          Cost: t.cost,
          'Came back': '',
          'Came back (%)': '',
          'Return sales': '',
          'Return profit (about)': '',
          'Payback (x)': '',
        },
      },
    });
  }, [data, money, periodName, branchIds, from, to, onLoaded]);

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
  const l = data.loyalty;
  const segment = (on) =>
    `px-3 py-1.5 rounded-md text-sm ${on ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`;
  const rows = data[tab] || [];
  const rateBar = (g, color) => (
    <div className="flex items-center gap-2">
      <div className="h-2.5 flex-1 rounded-full bg-gray-shadow10 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{ width: `${g.rate || 0}%`, background: color }}
        />
      </div>
      <span className="text-sm font-semibold w-14 text-right">
        {pct(g.rate)}
      </span>
    </div>
  );

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <p className="mx-3 sm:mx-5 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black">
        <span className="font-semibold">What rewards really cost:</span>{' '}
        discounts before tax, and free items at what their stock cost you (not
        their shelf price). Customer promos &gt; Rewards given shows them at
        shelf value.
      </p>

      {t.ordersWithRewards === 0 ? (
        <p className="text-sm text-text-gray py-10 text-center">
          No rewards or discounts were used in this period.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
            <Kpi
              label="Rewards cost"
              value={money(t.cost)}
              note={`${pct(t.costShare)} of sales · ${formatCount(t.ordersWithRewards)} of ${formatCount(t.orders)} orders`}
            />
            <Kpi
              label="Discounts"
              value={money(t.discounts)}
              tone={DISCOUNT}
              note="Taken off sales, before tax"
            />
            <Kpi
              label="Free items"
              value={money(t.freeItemsCost)}
              tone={FREE}
              note={`What they cost you · ${money(t.freeItemsValue)} at shelf price`}
            />
            <Kpi
              label="Margin"
              value={pct(t.margin)}
              note={
                <>
                  {pct(t.marginWithout)} without rewards ·{' '}
                  <span style={{ color: DOWN }} aria-hidden>
                    ▼
                  </span>{' '}
                  {Math.abs(t.marginPoints ?? 0).toFixed(1)} pts
                </>
              }
            />
          </section>

          {t.flagged > 0 && (
            <p className="mx-3 sm:mx-5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-text-black">
              {formatCount(t.flagged)} reward use(s) are flagged for review;
              they are counted, since the customer got them.
            </p>
          )}

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
            <h3 className="font-semibold">Do they bring customers back?</h3>
            <p className="text-xs text-text-gray">
              Customers who bought again within {l.days} days (of first using a
              reward, or for the others, of their first visit in the period), up
              to {new Date(l.until).toLocaleDateString()}. Only customers linked
              to their sales count.
            </p>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-sm">
                  Used a reward ({formatCount(l.rewarded.customers)})
                </span>
                {rateBar(l.rewarded, UP)}
                <span className="text-xs text-text-gray">
                  {formatCount(l.rewarded.cameBack)} came back ·{' '}
                  {money(l.rewarded.perCustomer || 0)} each on return visits
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-sm">
                  Didn&apos;t ({formatCount(l.others.customers)})
                </span>
                {rateBar(l.others, '#6B7280')}
                <span className="text-xs text-text-gray">
                  {formatCount(l.others.cameBack)} came back ·{' '}
                  {money(l.others.perCustomer || 0)} each on return visits
                </span>
              </div>
            </div>
          </section>

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
            <h3 className="font-semibold">Rewards cost over time</h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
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
                  <Tooltip
                    cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                    content={({ active, payload }) => {
                      const b = active && payload?.[0]?.payload;
                      if (!b) return null;
                      return (
                        <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md">
                          <p className="font-semibold">{b.label}</p>
                          <p>
                            <span style={{ color: DISCOUNT }} aria-hidden>
                              ■
                            </span>{' '}
                            Discounts: {money(b.discounts)}
                          </p>
                          <p>
                            <span style={{ color: FREE }} aria-hidden>
                              ■
                            </span>{' '}
                            Free items: {money(b.freeItemsCost)}
                          </p>
                          <p className="text-text-gray">
                            {b.sales > 0
                              ? `${pct((b.cost / (b.sales + b.discounts)) * 100)} of sales`
                              : 'No sales'}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="discounts"
                    name="Discounts"
                    stackId="c"
                    fill={DISCOUNT}
                    maxBarSize={40}
                    stroke="#FFFFFF"
                    strokeWidth={1}
                  />
                  <Bar
                    dataKey="freeItemsCost"
                    name="Free items (cost)"
                    stackId="c"
                    fill={FREE}
                    maxBarSize={40}
                    radius={[4, 4, 0, 0]}
                    stroke="#FFFFFF"
                    strokeWidth={1}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <div className="flex flex-wrap gap-1 px-3 sm:px-5">
            {TABS.map((x) => (
              <button
                key={x.key}
                type="button"
                aria-pressed={tab === x.key}
                onClick={() => setTab(x.key)}
                className={segment(tab === x.key)}
              >
                {x.label}
              </button>
            ))}
          </div>

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-shadow10 text-left">
                <tr>
                  <th className={th}>
                    {TABS.find((x) => x.key === tab).label.replace(/s$/, '')}
                  </th>
                  <th className={`${th} text-right`}>Uses</th>
                  <th className={`${th} text-right`}>Discounts</th>
                  <th className={`${th} text-right`}>Free items</th>
                  <th className={`${th} text-right`}>Cost</th>
                  {tab === 'promos' ? (
                    <>
                      <th className={`${th} text-right`}>Came back</th>
                      <th className={`${th} text-right`}>Return sales</th>
                      <th className={`${th} text-right`}>Payback</th>
                    </>
                  ) : (
                    <th className={`${th} text-right`}>Share</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r._id || r.name}
                    className="border-t border-gray-border"
                  >
                    <td className="px-3 py-2">
                      <p className="font-medium">{r.name}</p>
                      {tab === 'promos' && (
                        <p className="text-xs text-text-gray">
                          {r.type === 'cash' ? 'Discount' : 'Free items'} ·{' '}
                          {formatCount(r.customers)} customer(s)
                        </p>
                      )}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(r.uses)}
                    </td>
                    <td className={`${td} text-right`}>{money(r.discounts)}</td>
                    <td className={`${td} text-right`}>
                      {money(r.freeItemsCost)}
                      {r.freeItemsValue > 0 && (
                        <span className="block text-xs text-text-gray">
                          {money(r.freeItemsValue)} shelf
                        </span>
                      )}
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {money(r.cost)}
                    </td>
                    {tab === 'promos' ? (
                      <>
                        <td className={`${td} text-right`}>
                          {formatCount(r.cameBack)} ({pct(r.cameBackRate)})
                        </td>
                        <td className={`${td} text-right`}>
                          {money(r.returnSales)}
                        </td>
                        <td className={`${td} text-right`}>
                          {r.payback === null ? (
                            '-'
                          ) : (
                            <span>
                              <span
                                style={{ color: r.payback >= 1 ? UP : DOWN }}
                                aria-hidden
                              >
                                {r.payback >= 1 ? '▲' : '▼'}{' '}
                              </span>
                              {r.payback}×
                            </span>
                          )}
                        </td>
                      </>
                    ) : (
                      <td className={`${td} text-right`}>{pct(r.share)}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {tab === 'promos' && (
              <p className="px-3 py-2 text-xs text-text-gray">
                Payback: the profit from the customers&apos; return visits (at
                the period&apos;s margin, {pct(l.margin)}) for each {money(1)}{' '}
                the promo cost. Above 1× it paid for itself.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default RewardsCost;
