'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchNetProfitService } from '@/services/reportServices';
import { sameDatesLastYear } from '../../commons/CompareModal';
import { bucketLabel, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  Profit Reports > "Net profit" (Pro: 'profit_reports'): gross profit less the expenses recorded on
  the Expenses page, step by step (EBITDA, EBIT), the break-even sales, by branch, by category, and
  the trend (controllers/netProfitController.js). Compared with the period before or last year.
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const GROSS = '#2563EB';
const NET = '#D97706';
const UP = '#16A34A';
const DOWN = '#DC2626';
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const shift = (key, n) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const periodBefore = ({ from, to }) => {
  const days =
    Math.round(
      (new Date(`${to}T12:00:00Z`) - new Date(`${from}T12:00:00Z`)) / 864e5
    ) + 1;
  return { from: shift(from, -days), to: shift(from, -1) };
};
const COMPARE = [
  { key: '', label: 'No comparison' },
  { key: 'before', label: 'The period before' },
  { key: 'year', label: 'Same dates last year' },
];

// the steps from sales to net profit: [key, label, sign, note, total?]
const STEPS = [
  ['grossSales', 'Gross sales', '', 'What customers paid, with tax'],
  ['vat', 'VAT', '−', 'Collected for the government: not yours'],
  ['otherTaxes', 'Other taxes', '−', 'Products’ own tax and any other tax'],
  ['sales', 'Sales', '=', 'Before tax, after discounts', true],
  [
    'costOfSales',
    'Cost of sales',
    '−',
    'What you sold, free items, waste, stock count differences, production',
  ],
  ['grossProfit', 'Gross profit', '=', '', true],
  [
    'running',
    'Indirect costs',
    '−',
    'Rent, salaries, utilities and the rest (loan interest, equipment and income tax come below)',
  ],
  [
    'ebitda',
    'EBITDA',
    '=',
    'Profit before loan interest, income tax and equipment wear',
    true,
  ],
  [
    'depreciation',
    'Equipment (depreciation)',
    '−',
    'Equipment price shared over the months it lasts',
  ],
  ['ebit', 'Operating profit (EBIT)', '=', '', true],
  ['interest', 'Loan interest', '−', ''],
  ['incomeTax', 'Income tax', '−', ''],
  ['netProfit', 'Net profit', '=', 'What the business kept', true],
];

const Change = ({ value }) =>
  value === null || value === undefined ? null : (
    <span className="text-xs" style={{ color: value >= 0 ? UP : DOWN }}>
      <span aria-hidden>{value >= 0 ? '▲' : '▼'}</span>{' '}
      {Math.abs(value).toLocaleString('en', { maximumFractionDigits: 1 })}%
    </span>
  );

const Kpi = ({ label, value, note, change }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray flex flex-wrap gap-2">
      {note}
      <Change value={change} />
    </span>
  </div>
);

const NetProfit = ({ filters, onLoaded }) => {
  const { from, to, branchIds } = filters;
  const pathname = usePathname() || '';
  const expensesLink = pathname.includes('/manager/')
    ? '/pages/account/manager/expenses'
    : '/pages/account/admin/expenses';
  // how the VAT was worked out: Tax Management (admins with Tax access)
  const vatLink = pathname.includes('/manager/')
    ? null
    : '/pages/account/admin/tax-management/vat-report';
  const [mode, setMode] = useState('');
  const compare = useMemo(
    () =>
      mode === 'before'
        ? periodBefore({ from, to })
        : mode === 'year'
          ? sameDatesLastYear({ from, to })
          : null,
    [mode, from, to]
  );
  const requestKey = JSON.stringify({ from, to, branchIds, compare });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchNetProfitService(JSON.parse(requestKey)).then((response) => {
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
  const compareName = data?.compare
    ? rangeLabel(
        String(data.compare.range.from).slice(0, 10),
        String(data.compare.range.to).slice(0, 10)
      )
    : null;
  const chart = useMemo(
    () =>
      (data?.trend?.points || []).map((p) => ({
        ...p,
        label: bucketLabel(p.key),
      })),
    [data]
  );

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const be = data.breakEven;
    let insight = `${periodName}: sales ${money(t.sales)}, gross profit ${money(t.grossProfit)} (${pct(t.margins.gross)}), indirect costs ${money(t.expenses)}, net profit ${money(t.netProfit)} (${pct(t.margins.net)}).`;
    if (be.salesNeeded !== null) {
      insight += be.reached
        ? ` Sales were ${money(be.gap)} above break-even.`
        : ` Sales were ${money(Math.abs(be.gap))} short of break-even (${money(be.salesNeeded)}).`;
    }
    const top = data.categories[0];
    if (top) insight += ` Biggest cost: ${top.label}, ${money(top.amount)}.`;
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Net profit',
        fileName: `net-profit_${from}_${to}`,
        metadata: {
          Report: 'Net profit',
          Period: periodName,
          ...(compareName ? { 'Compared with': compareName } : {}),
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          Sales: 'before tax, after discounts',
          'Indirect costs':
            'from the Indirect costs page, spread over the days they cover; whole-business costs shared between branches as set on each',
          Generated: new Date().toLocaleString(),
        },
        data: STEPS.map(([key, label]) => ({
          Line: label,
          Amount: t[key],
          '% of sales':
            t.sales > 0 ? Math.round((t[key] / t.sales) * 1000) / 10 : '',
          ...(data.compare ? { [compareName]: data.compare.totals[key] } : {}),
        })),
      },
    });
  }, [data, money, periodName, compareName, branchIds, from, to, onLoaded]);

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
  const ct = data.compare?.totals;
  const be = data.breakEven;
  const ofSales = (v) => (t.sales > 0 ? pct((v / t.sales) * 100) : '-');

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}

      <div className="flex flex-wrap items-center gap-2 px-3 sm:px-5">
        <label className="text-sm text-text-gray flex items-center gap-2">
          Compare with
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="h-9 rounded-md border border-gray-border px-2 text-sm text-text-black"
          >
            {COMPARE.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        {compareName && (
          <span className="text-xs text-text-gray">{compareName}</span>
        )}
      </div>

      {data.expenseCount === 0 && (
        <p className="mx-3 sm:mx-5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
          No indirect costs are recorded yet, so net profit is the same as gross
          profit.{' '}
          <Link href={expensesLink} className="text-brand-blue hover:underline">
            Add your rent, salaries and other indirect costs
          </Link>{' '}
          to see what the business really keeps.
        </p>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
        <Kpi
          label="Sales"
          value={money(t.sales)}
          note={`Before tax · ${money(t.grossSales)} with tax`}
          change={data.change?.sales}
        />
        <Kpi
          label="Gross profit"
          value={money(t.grossProfit)}
          note={`${pct(t.margins.gross)} of sales`}
          change={data.change?.grossProfit}
        />
        <Kpi
          label="Indirect costs"
          value={money(t.expenses)}
          note={`${ofSales(t.expenses)} of sales`}
          change={data.change?.expenses}
        />
        <Kpi
          label="Net profit"
          value={
            <span style={{ color: t.netProfit < 0 ? DOWN : undefined }}>
              {money(t.netProfit)}
            </span>
          }
          note={`${pct(t.margins.net)} of sales`}
          change={data.change?.netProfit}
        />
      </section>

      {/* from sales to net profit */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
        <h3 className="px-3 pt-3 text-sm font-semibold">
          From gross sales to net profit
        </h3>
        {vatLink && t.vat > 0 && (
          <p className="px-3 text-xs text-text-gray">
            How the VAT was worked out, down to each item sold:{' '}
            <Link href={vatLink} className="text-brand-blue hover:underline">
              Tax Management › VAT report
            </Link>
          </p>
        )}
        <table className="w-full text-sm mt-2">
          <thead className="bg-gray-shadow10 text-left">
            <tr>
              <th className={th}>Line</th>
              <th className={`${th} text-right`}>Amount</th>
              <th className={`${th} text-right`}>Of sales</th>
              {ct && <th className={`${th} text-right`}>{compareName}</th>}
            </tr>
          </thead>
          <tbody>
            {STEPS.map(([key, label, sign, note, total]) => (
              <tr
                key={key}
                className={`border-t border-gray-border ${total ? 'bg-gray-shadow10 font-semibold' : ''}`}
              >
                <td className={`${td} whitespace-normal`}>
                  <span className="inline-block w-4 text-text-gray">
                    {sign}
                  </span>
                  {label}
                  {note && (
                    <span className="block pl-4 text-xs font-normal text-text-gray">
                      {note}
                    </span>
                  )}
                </td>
                <td
                  className={`${td} text-right tabular-nums`}
                  style={{
                    color: total && t[key] < 0 ? DOWN : undefined,
                  }}
                >
                  {money(t[key])}
                </td>
                <td className={`${td} text-right tabular-nums text-text-gray`}>
                  {['grossSales', 'sales'].includes(key) ? '' : ofSales(t[key])}
                </td>
                {ct && (
                  <td
                    className={`${td} text-right tabular-nums text-text-gray`}
                  >
                    {money(ct[key])}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* break-even */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-2 text-sm">
        <h3 className="font-semibold">Break-even</h3>
        {be.salesNeeded === null ? (
          <p className="text-text-gray">
            {t.sales > 0
              ? 'The gross margin was 0 or less: no amount of sales covers the costs at these prices.'
              : 'No sales in this period.'}
          </p>
        ) : (
          <>
            <p>
              To cover indirect costs and equipment ({money(be.fixedCosts)}) at
              your gross margin of {pct(be.grossMargin)}, you needed sales of{' '}
              <span className="font-semibold">{money(be.salesNeeded)}</span>{' '}
              (about {money(be.perDay)} a day). You sold {money(t.sales)} (about{' '}
              {money(be.actualPerDay)} a day).
            </p>
            <div className="h-3 rounded-full bg-gray-shadow10 overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, (t.sales / be.salesNeeded) * 100)}%`,
                  background: be.reached ? UP : NET,
                }}
              />
            </div>
            <p style={{ color: be.reached ? UP : DOWN }}>
              <span aria-hidden>{be.reached ? '▲' : '▼'}</span>{' '}
              {be.reached
                ? `${money(be.gap)} above break-even.`
                : `${money(Math.abs(be.gap))} short of break-even.`}
            </p>
            <p className="text-xs text-text-gray">
              Loan interest and income tax are not in the break-even.
            </p>
          </>
        )}
      </section>

      {/* trend */}
      {chart.length > 1 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-2">
          <h3 className="text-sm font-semibold">
            Gross and net profit by {data.trend.unit}
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={chart}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={16}
                />
                <YAxis
                  tickFormatter={(v) => money(v, { compact: true })}
                  tick={{ fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={64}
                />
                <ReferenceLine y={0} stroke="#9CA3AF" />
                <Tooltip
                  formatter={(v, name) => [money(v), name]}
                  labelFormatter={(l) =>
                    data.trend.unit === 'week' ? `Week of ${l}` : l
                  }
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="grossProfit"
                  name="Gross profit"
                  stroke={GROSS}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="netProfit"
                  name="Net profit"
                  stroke={NET}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-text-gray">
            Indirect costs are spread over the days they cover, so a monthly
            rent counts a little every day.
          </p>
        </section>
      )}

      <div className="grid lg:grid-cols-2 gap-4 px-3 sm:px-5">
        {/* by category */}
        <section className="rounded-xl border border-gray-border overflow-x-auto">
          <h3 className="px-3 pt-3 text-sm font-semibold">
            Indirect costs by category
          </h3>
          {data.categories.length === 0 ? (
            <p className="px-3 py-6 text-sm text-text-gray">
              No indirect costs in this period.
            </p>
          ) : (
            <table className="w-full text-sm mt-2">
              <thead className="bg-gray-shadow10 text-left">
                <tr>
                  <th className={th}>Category</th>
                  <th className={`${th} text-right`}>Amount</th>
                  <th className={`${th} text-right`}>Of sales</th>
                </tr>
              </thead>
              <tbody>
                {data.categories.map((c) => (
                  <tr key={c.key} className="border-t border-gray-border">
                    <td className={td}>{c.label}</td>
                    <td className={`${td} text-right tabular-nums`}>
                      {money(c.amount)}
                    </td>
                    <td
                      className={`${td} text-right tabular-nums text-text-gray`}
                    >
                      {pct(c.ofSales)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* by branch */}
        <section className="rounded-xl border border-gray-border overflow-x-auto">
          <h3 className="px-3 pt-3 text-sm font-semibold">By branch</h3>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10 text-left">
              <tr>
                <th className={th}>Branch</th>
                <th className={`${th} text-right`}>Gross profit</th>
                <th
                  className={`${th} text-right`}
                  title="Costs of the branch itself"
                >
                  Own costs
                </th>
                <th
                  className={`${th} text-right`}
                  title="Its share of whole-business costs"
                >
                  Shared costs
                </th>
                <th className={`${th} text-right`}>Net profit</th>
              </tr>
            </thead>
            <tbody>
              {data.branches.map((b) => (
                <tr key={b._id} className="border-t border-gray-border">
                  <td className={td}>{b.name}</td>
                  <td className={`${td} text-right tabular-nums`}>
                    {money(b.grossProfit)}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>
                    {money(b.ownCosts)}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>
                    {money(b.sharedCosts)}
                  </td>
                  <td
                    className={`${td} text-right tabular-nums font-semibold`}
                    style={{ color: b.netProfit < 0 ? DOWN : undefined }}
                  >
                    {money(b.netProfit)}
                    <span className="block text-xs font-normal text-text-gray">
                      {pct(b.margins.net)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
};

export default NetProfit;
