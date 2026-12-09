'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchProfitBridgeReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BasisNotice from '../../commons/BasisNotice';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  Profit Reports > "Profit Bridge" (Plus: 'profit_bridge'): from sales to gross profit, step by
  step: what the sales should have cost by the recipes, then what the stock lost on top
  (controllers/profitReportController.js).
    Sales                       on the toolbar's basis (Net by default, after cash discounts)
    Cost of sales (by recipe)   what the sales and free reward items took from the stock, with
                                what production made priced at its recipe cost
    Profit by recipe            the profit had the stock lost nothing
    Waste                       approved waste entries recorded in the period
    Shrinkage                   stock takes' corrections in the period: missing less found over
                                (packaging left out)
    Packaging (stock takes)     packaging over-used less not handed out: its own step, because
                                packaging "found over" is a saving, not stock that turned up
    Production losses           what production lost (wasted, or used beyond the recipe) in what
                                was sold
    Gross profit                what is left: the Gross Profit report's profit
*/
const TABS = [
  { key: 'branches', label: 'Branches' },
  { key: 'waste', label: 'Waste' },
  { key: 'shrinkage', label: 'Shrinkage' },
  { key: 'packaging', label: 'Packaging' },
  { key: 'production', label: 'Production' },
];
const REASONS = {
  expired: 'Expired',
  spoiled: 'Spoiled',
  damaged: 'Damaged',
  theft: 'Theft',
  other: 'Other',
};
// a total, a cost, a loss, and a step that gave back (a gain)
const COLORS = {
  total: '#2563EB',
  cost: '#F59E0B',
  loss: '#DC2626',
  gain: '#16A34A',
};
// on each step's label: what pushes profit up, and what takes it down (totals: none)
const ARROWS = { cost: '▼', loss: '▼', gain: '▲' };
const KIND_LABEL = {
  total: 'Total',
  cost: 'Cost',
  loss: 'Loss',
  gain: 'Saving',
};
const STEP_NOTES = {
  sales: 'what was sold',
  recipeCost: 'what the sales took from the stock, priced by the recipes',
  recipeProfit: 'had the stock lost nothing (ideal profit)',
  waste: 'approved waste entries(lost to waste)',
  shrinkage:
    'stock takes: missing less found over or missing (packaging not included)',
  packaging: 'stock takes: packaging over-used less not handed out',
  production: 'wasted, or used beyond the recipe, in what was sold',
  profit: 'what is left: sales less everything the stock cost',
};

const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const kindOf = (s) =>
  s.kind === 'total'
    ? 'total'
    : s.key === 'recipeCost'
      ? 'cost'
      : s.value < 0
        ? 'gain'
        : 'loss';

const ProfitBridge = ({ filters, onLoaded }) => {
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
  const [tab, setTab] = useState('branches');
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchProfitBridgeReportService(JSON.parse(requestKey)).then((response) => {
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

  // the waterfall: each bar floats from where the last step left off
  const chart = useMemo(
    () =>
      (data?.steps || []).map((s) => ({
        ...s,
        range: [Math.min(s.from, s.to), Math.max(s.from, s.to)],
        kind: kindOf(s),
      })),
    [data]
  );

  // what the export holds: the breakdown on screen, with the steps in its header
  const exportRows = useMemo(() => {
    if (!data) return { title: '', rows: [], totals: null };
    const t = data.totals;
    if (tab === 'waste') {
      return {
        title: 'Waste by material',
        rows: data.waste.materials.map((m) => ({
          Material: m.name,
          Quantity: m.quantity,
          Unit: m.unit,
          Cost: m.cost,
        })),
        totals: { Material: 'Total', Quantity: '', Unit: '', Cost: t.waste },
      };
    }
    if (tab === 'shrinkage') {
      return {
        title: 'Shrinkage by material',
        rows: data.shrinkage.materials.map((m) => ({
          Material: m.name,
          'Quantity corrected': m.quantity,
          Unit: m.unit,
          Missing: m.short,
          'Found over': m.over,
          Shrinkage: m.net,
        })),
        totals: {
          Material: 'Total',
          'Quantity corrected': '',
          Unit: '',
          Missing: t.short,
          'Found over': t.over,
          Shrinkage: t.shrinkage,
        },
      };
    }
    if (tab === 'packaging') {
      return {
        title: 'Packaging found by stock takes',
        rows: data.packaging.materials.map((m) => ({
          Packaging: m.name,
          'Quantity corrected': m.quantity,
          Unit: m.unit,
          'Over-used': m.overUsed,
          Saved: m.saved,
          'Net cost': m.net,
        })),
        totals: {
          Packaging: 'Total',
          'Quantity corrected': '',
          Unit: '',
          'Over-used': t.packagingOverUsed,
          Saved: t.packagingSaved,
          'Net cost': t.packaging,
        },
      };
    }
    if (tab === 'production') {
      return {
        title: 'Production losses by prepared material',
        rows: data.production.materials.map((m) => ({
          'Prepared material': m.name,
          'Used in sales': m.sold,
          'Production loss': m.loss,
        })),
        totals: {
          'Prepared material': 'Total',
          'Used in sales': '',
          'Production loss': t.production,
        },
      };
    }
    const row = (b) => ({
      Sales: b.sales,
      'Cost of sales (by recipe)': b.recipeCost,
      Waste: b.waste,
      Shrinkage: b.shrinkage,
      Packaging: b.packaging,
      'Production losses': b.production,
      'Gross profit': b.profit,
      'Margin (%)': b.margin ?? '',
    });
    return {
      title: 'Profit Bridge by branch',
      rows: data.branches.map((b) => ({ Branch: b.name, ...row(b) })),
      totals: { Branch: 'Total', ...row(t) },
    };
  }, [data, tab]);

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const branchNames = branchIds.length
      ? data.filters.branches
          .filter((b) => branchIds.includes(b._id))
          .map((b) => b.name)
      : ['All branches'];
    const biggest = [
      { label: 'waste', value: t.waste },
      { label: 'shrinkage', value: t.shrinkage },
      { label: 'packaging over-used', value: t.packaging },
      { label: 'production losses', value: t.production },
    ].sort((a, b) => b.value - a.value)[0];
    let insight = `${periodName}: by the recipes, ${money(t.sales)} of sales would have made ${money(t.recipeProfit)}; after waste, shrinkage, packaging and production losses the gross profit is ${money(t.profit)} (${pct(t.margin)} margin).`;
    if (t.packaging < 0) {
      insight += ` Packaging not handed out saved ${money(-t.packaging)}.`;
    }
    if (t.lost > 0) {
      insight += ` The stock lost ${money(t.lost)}${t.lostShare !== null ? `, ${pct(t.lostShare)} of the gross profit` : ''}; the most from ${biggest.label} (${money(biggest.value)}).`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: exportRows.title,
        fileName: `profit-bridge-${tab}_${from}_${to}`,
        metadata: {
          Report: exportRows.title,
          Period: periodName,
          Branches: branchNames,
          Sales: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          ...Object.fromEntries(
            data.steps.map((s) => [s.label, money(s.value)])
          ),
          Generated: new Date().toLocaleString(),
        },
        data: exportRows.rows,
        totals: exportRows.totals,
      },
    });
  }, [data, exportRows, tab, money, periodName, branchIds, from, to, onLoaded]);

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
  const segment = (on) =>
    `px-3 py-1.5 rounded-md text-sm ${on ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`;
  const share = (v) => (t.sales > 0 ? pct((v / t.sales) * 100) : '-');
  const tone = (v) => (v < 0 ? 'text-error' : '');

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      {data.shiftFilter && (
        <p className="mx-3 sm:mx-5 rounded-lg border border-brand-blue/30 bg-blue-50 px-3 py-2 text-xs text-text-black">
          <span className="font-semibold">Chosen shifts only:</span> their
          sales, and the waste and production recorded on them. Stock takes are
          not made on a shift, so the shrinkage and packaging steps are left
          out; the Shift Variances report has what shift counts found.
        </p>
      )}
      <BasisNotice
        basis={data.basis}
        money={money}
        showDiscounts={false}
        taxNote={`${net ? 'sales excluding tax' : "sales including each product's own tax and its share of VAT"}, ${afterDiscounts ? 'after' : 'before'} cash discounts. Costs: the stock at its batches' cost.`}
      />

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-4 justify-items-center">
        <KpiCard
          title="Sales"
          value={money(t.sales)}
          subText={`${formatCount(t.orders)} sale(s) · ${net ? 'excl.' : 'incl.'} tax`}
        />
        <KpiCard
          title="Profit by Recipe"
          value={money(t.recipeProfit)}
          subText={`${pct(t.recipeMargin)} · had the stock lost nothing`}
          color="bg-brand-blue"
        />
        <KpiCard
          title="Lost from Stock"
          value={money(t.lost)}
          subText={
            t.lostShare !== null
              ? `${pct(t.lostShare)} of the profit by recipe`
              : 'waste, shrinkage, production'
          }
          color="bg-[#DC2626]"
        />
        <KpiCard
          title="Gross Profit"
          value={money(t.profit)}
          subText={`${pct(t.margin)} margin`}
        />
      </section>

      {/* the bridge */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">From sales to profit</h3>
          <ul className="flex flex-wrap gap-3 text-xs text-text-gray">
            {Object.entries(KIND_LABEL).map(([kind, label]) => (
              <li key={kind} className="flex items-center gap-1.5">
                <span
                  className="inline-block w-3 h-3 rounded-sm"
                  style={{ background: COLORS[kind] }}
                />
                {label}
                {ARROWS[kind] && (
                  <span style={{ color: COLORS[kind] }}>{ARROWS[kind]}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
        {t.sales <= 0 && t.lost === 0 ? (
          <p className="text-sm text-text-gray py-8 text-center">
            No sales or stock losses in this period.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chart}
                margin={{ top: 24, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  interval={0}
                  height={44}
                  tickFormatter={(v) => v.replace(' (by recipe)', '')}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => money(v, { compact: true })}
                  width={64}
                />
                {/* the zero line: above it is profit, below it a loss */}
                <ReferenceLine y={0} stroke="#374151" strokeWidth={1.5} />
                <Tooltip
                  cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                  content={({ active, payload }) => {
                    const s = active && payload?.[0]?.payload;
                    if (!s) return null;
                    return (
                      <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md">
                        <p className="font-semibold">{s.label}</p>
                        <p>
                          {s.kind === 'total' ? '' : s.value < 0 ? '+ ' : '- '}
                          {money(Math.abs(s.value))}
                          {s.key !== 'sales' && ` · ${share(s.value)} of sales`}
                        </p>
                        {s.kind !== 'total' && (
                          <p className="text-text-gray">
                            {money(s.from)} → {money(s.to)}
                          </p>
                        )}
                        <p className="text-text-gray">{STEP_NOTES[s.key]}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="range" radius={[4, 4, 4, 4]} maxBarSize={64}>
                  {chart.map((s) => (
                    <Cell key={s.key} fill={COLORS[s.kind]} />
                  ))}
                  <LabelList
                    dataKey="value"
                    content={({ x, y, width, index }) => {
                      const s = chart[index];
                      if (!s || x === undefined) return null;
                      const arrow = ARROWS[s.kind];
                      return (
                        <text
                          x={Number(x) + Number(width) / 2}
                          y={Number(y) - 6}
                          textAnchor="middle"
                          fontSize={11}
                          fill="#374151"
                        >
                          {arrow && (
                            <tspan fill={COLORS[s.kind]} fontSize={12}>
                              {arrow}{' '}
                            </tspan>
                          )}
                          {money(Math.abs(s.value), { compact: true })}
                        </text>
                      );
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="overflow-auto rounded-lg border border-gray-border">
          <table className="w-full text-sm">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Step</th>
                <th className={`${th} text-right`}>Amount</th>
                <th className={`${th} text-right`}>% of sales</th>
                <th className={`${th} text-right`}>Left</th>
              </tr>
            </thead>
            <tbody>
              {chart.map((s) => (
                <tr
                  key={s.key}
                  className={`border-t border-gray-border ${s.kind === 'total' ? 'font-semibold' : ''}`}
                >
                  <td className={td}>
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ background: COLORS[s.kind] }}
                      />
                      {ARROWS[s.kind] && (
                        <span
                          className="text-xs"
                          style={{ color: COLORS[s.kind] }}
                          aria-label={
                            s.kind === 'gain'
                              ? 'adds to profit'
                              : 'takes from profit'
                          }
                        >
                          {ARROWS[s.kind]}
                        </span>
                      )}
                      {s.label}
                    </span>
                    <span className="block pl-[18px] text-[11px] text-text-gray font-normal whitespace-normal">
                      {STEP_NOTES[s.key]}
                      {s.key === 'recipeCost' &&
                        t.rewardCost > 0 &&
                        `; ${money(t.rewardCost)} of it free reward items`}
                    </span>
                  </td>
                  <td className={`${td} text-right`}>
                    {money(Math.abs(s.value))}
                  </td>
                  <td className={`${td} text-right text-text-gray`}>
                    {s.key === 'sales' ? '100%' : share(s.value)}
                  </td>
                  <td className={`${td} text-right ${tone(s.to)}`}>
                    {money(s.to)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-text-gray">
          The last step is the Gross Profit report&apos;s profit: sales less
          everything the stock cost (opening stock + what came in − what went
          out − closing stock). Production losses count when what was made is
          sold; losses on what is still in stock show later. Running expenses
          (rent, wages) are not recorded.
        </p>
      </section>

      {/* breakdowns */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div
          className="flex flex-wrap w-fit rounded-lg border border-gray-border p-0.5"
          role="group"
          aria-label="Breakdown"
        >
          {TABS.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => setTab(v.key)}
              aria-pressed={tab === v.key}
              className={segment(tab === v.key)}
            >
              {v.label}
            </button>
          ))}
        </div>

        {tab === 'branches' && (
          <Table
            empty="No branch had sales or stock losses in this period."
            head={[
              'Branch',
              'Sales',
              'Cost (recipe)',
              'Waste',
              'Shrinkage',
              'Packaging',
              'Production',
              'Gross profit',
              'Margin',
            ]}
            rows={data.branches.map((b) => ({
              key: b._id,
              cells: [
                b.name,
                money(b.sales),
                money(b.recipeCost),
                money(b.waste),
                money(b.shrinkage),
                money(b.packaging),
                money(b.production),
                <span key="p" className={`font-semibold ${tone(b.profit)}`}>
                  {money(b.profit)}
                </span>,
                pct(b.margin),
              ],
            }))}
          />
        )}

        {tab === 'waste' && (
          <div className="flex flex-col gap-3">
            {data.waste.reasons.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {data.waste.reasons.map((r) => (
                  <span
                    key={r.reason}
                    className="rounded-full border border-gray-border px-3 py-1 text-xs"
                  >
                    {REASONS[r.reason] || r.reason}: {money(r.cost)} ·{' '}
                    {formatCount(r.entries)} entr{r.entries === 1 ? 'y' : 'ies'}
                  </span>
                ))}
              </div>
            )}
            <Table
              empty="No approved waste in this period."
              head={['Material', 'Quantity', 'Cost', '% of sales']}
              rows={data.waste.materials.map((m) => ({
                key: m._id,
                cells: [
                  m.name,
                  `${formatCount(m.quantity)} ${m.unit}`,
                  money(m.cost),
                  share(m.cost),
                ],
              }))}
            />
          </div>
        )}

        {tab === 'shrinkage' && (
          <Table
            empty="No stock take corrections in this period."
            head={[
              'Material',
              'Quantity corrected',
              'Missing',
              'Found over',
              'Shrinkage',
            ]}
            rows={data.shrinkage.materials.map((m) => ({
              key: m._id,
              cells: [
                m.name,
                `${m.quantity > 0 ? '+' : ''}${formatCount(m.quantity)} ${m.unit}`,
                money(m.short),
                money(m.over),
                <span
                  key="n"
                  className={`font-semibold ${m.net > 0 ? 'text-error' : 'text-green-700'}`}
                >
                  {money(m.net)}
                </span>,
              ],
            }))}
            note="From posted stock takes counted in the period, at the batches' cost. A negative figure: more found than missing. Packaging is on its own tab."
          />
        )}

        {tab === 'packaging' && (
          <Table
            empty="No stock take corrected packaging in this period."
            head={[
              'Packaging',
              'Quantity corrected',
              'Over-used',
              'Saved',
              'Net cost',
            ]}
            rows={data.packaging.materials.map((m) => ({
              key: m._id,
              cells: [
                m.name,
                `${m.quantity > 0 ? '+' : ''}${formatCount(m.quantity)} ${m.unit}`,
                money(m.overUsed),
                money(m.saved),
                <span
                  key="n"
                  className={`font-semibold ${m.net > 0 ? 'text-error' : 'text-green-700'}`}
                >
                  {money(m.net)}
                </span>,
              ],
            }))}
            note="Packaging comes off with every sale, so a stock take finding more than the books is packaging not handed out (a saving), and finding less is packaging over-used. A negative net cost: saved. Planned against used, per order: the Packaging report."
          />
        )}

        {tab === 'production' && (
          <div className="flex flex-col gap-4">
            <Table
              empty="Nothing made by production was sold in this period."
              head={['Prepared material', 'Used in sales', 'Production loss']}
              rows={data.production.materials.map((m) => ({
                key: m._id,
                cells: [
                  m.name,
                  `${formatCount(m.sold)} ${m.unit}`,
                  <span
                    key="l"
                    className={`font-semibold ${m.loss > 0 ? 'text-error' : 'text-green-700'}`}
                  >
                    {money(m.loss)}
                  </span>,
                ],
              }))}
              note="The real cost of what was sold less its cost by the recipes. A negative figure: production used less than the recipe."
            />
            <div className="flex flex-col gap-2">
              <h4 className="text-sm font-semibold">
                Made in this period, as recorded
              </h4>
              <Table
                empty="No approved production in this period."
                head={[
                  'Prepared material',
                  'Made',
                  'Batches',
                  'Wasted',
                  'Over the recipe',
                ]}
                rows={data.production.made.map((m) => ({
                  key: m._id,
                  cells: [
                    m.name,
                    `${formatCount(m.quantity)} ${m.unit}`,
                    formatCount(m.conversions),
                    money(m.wastedCost),
                    <span key="o" className={tone(-m.overRecipeCost)}>
                      {money(m.overRecipeCost)}
                    </span>,
                  ],
                }))}
                note="What the ingredients wasted or used beyond the recipe cost as they were made. It reaches the bridge as what was made is sold."
              />
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

// a plain breakdown table: the first column left, the rest right
const Table = ({ head, rows, empty, note }) => (
  <div className="flex flex-col gap-2">
    {!rows.length ? (
      <p className="text-sm text-text-gray py-6 text-center">{empty}</p>
    ) : (
      <div className="max-h-[60vh] overflow-auto rounded-lg border border-gray-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-shadow10 z-10">
            <tr>
              {head.map((h, i) => (
                <th
                  key={h}
                  className={`${th} ${i ? 'text-right' : 'text-left'}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-gray-border">
                {r.cells.map((c, i) => (
                  <td
                    key={i}
                    className={`${td} ${i ? 'text-right' : 'text-left font-medium max-w-[260px] truncate'}`}
                  >
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    {note && <p className="text-xs text-text-gray">{note}</p>}
  </div>
);

export default ProfitBridge;
