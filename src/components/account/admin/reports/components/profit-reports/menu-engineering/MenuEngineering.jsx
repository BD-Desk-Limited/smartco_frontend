'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { FaFlask } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchMenuEngineeringReportService } from '@/services/reportServices';
import BasisNotice from '../../commons/BasisNotice';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';
import Playground, { ClassChip } from './Playground';
import { CLASS_ORDER, CLASS_STYLE, classOf } from './menuClasses';

/*
  Profit Reports > "Menu Engineering" (Premium: 'profit_insights'): each product's margin per unit
  against how much it sells, in four groups (menuClasses.jsx), within its category or across all
  products (controllers/menuEngineeringController.js). Margins are on the cost by recipe, as Gross
  Profit. A product opens the Playground (try other batches, costs and prices); "What if a
  material costs more" shows what a price rise does to every product that uses it.
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
// Tailwind needs the class names written out
const CARD_TONE = {
  star: 'border-l-[#16A34A]',
  puzzle: 'border-l-[#2563EB]',
  workhorse: 'border-l-[#D97706]',
  dog: 'border-l-[#DB2777]',
};

// the scatter's markers: one shape per group (never color alone)
const Marker = ({ cx, cy, payload, size = 9 }) => {
  if (cx === undefined || cy === undefined) return null;
  const style = CLASS_STYLE[payload?.class];
  const fill = style?.color || '#6B7280';
  const s = size;
  const common = { fill, stroke: '#FFFFFF', strokeWidth: 2 };
  switch (style?.shape) {
    case 'diamond':
      return (
        <polygon
          points={`${cx},${cy - s} ${cx + s},${cy} ${cx},${cy + s} ${cx - s},${cy}`}
          {...common}
        />
      );
    case 'square':
      return (
        <rect
          x={cx - s * 0.8}
          y={cy - s * 0.8}
          width={s * 1.6}
          height={s * 1.6}
          rx={2}
          {...common}
        />
      );
    case 'triangle':
      return (
        <polygon
          points={`${cx},${cy - s} ${cx + s},${cy + s * 0.8} ${cx - s},${cy + s * 0.8}`}
          {...common}
        />
      );
    case 'star': {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const r = i % 2 ? s * 0.5 : s * 1.15;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        return `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`;
      }).join(' ');
      return <polygon points={pts} {...common} />;
    }
    default:
      return <circle cx={cx} cy={cy} r={s * 0.8} {...common} />;
  }
};

const MenuEngineering = ({ filters, onLoaded }) => {
  const { from, to, branchIds, taxBasis, discounts } = filters;
  const shifts = filters.exclude?.shifts || null;
  const [group, setGroup] = useState('category');
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    taxBasis,
    discounts,
    shifts,
    group,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [chartKey, setChartKey] = useState(null); // the group the chart shows
  const [only, setOnly] = useState(null); // a group the table is narrowed to
  const [trying, setTrying] = useState(null); // the product in the Playground
  const [whatIf, setWhatIf] = useState({ material: '', percent: '10' });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchMenuEngineeringReportService(JSON.parse(requestKey)).then(
      (response) => {
        if (!current) return;
        if (response.data) setData(response.data);
        setResult({ key, error: response.error || null });
      }
    );
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const money = useCallback(
    (value, opts) => formatMoney(value, data?.currency, opts),
    [data?.currency]
  );
  const periodName = rangeLabel(from, to);
  const groupOf = useMemo(
    () => new Map((data?.groups || []).map((g) => [g.key, g])),
    [data]
  );
  const shownGroup =
    groupOf.get(chartKey) || (data?.groups?.length ? data.groups[0] : null);
  const points = useMemo(
    () =>
      (data?.products || [])
        .filter((p) => p.groupKey === shownGroup?.key)
        .map((p) => ({ ...p, x: p.share, y: p.unitMargin })),
    [data, shownGroup]
  );
  const rows = useMemo(
    () => (data?.products || []).filter((p) => !only || p.class === only),
    [data, only]
  );

  // what if a material costs more: every product that uses it (through prepared ones too)
  const material = (data?.materials || []).find(
    (m) => m._id === whatIf.material
  );
  const change = Number(whatIf.percent) || 0;
  const impact = useMemo(() => {
    if (!material || material.latestCost === null) return null;
    const list = (data?.products || [])
      .map((p) => {
        const use = p.usage.find((u) => u.material === material._id);
        if (!use) return null;
        const more = use.perUnit * material.latestCost * (change / 100);
        const margin = p.unitMargin - more;
        const g = groupOf.get(p.groupKey);
        return {
          ...p,
          perUnit: use.perUnit,
          more,
          margin,
          profitChange: -more * p.quantity,
          next: classOf(p.popular, margin, g?.marginCut ?? 0),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.profitChange - b.profitChange);
    return {
      list,
      total: list.reduce((s, p) => s + p.profitChange, 0),
    };
  }, [material, change, data, groupOf]);

  const branchList = useMemo(() => {
    const all = data?.filters?.branches || [];
    return branchIds.length
      ? all.filter((b) => branchIds.includes(b._id))
      : all;
  }, [data, branchIds]);

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const top = data.products.filter((p) => p.class === 'star')[0];
    const horse = data.products.filter((p) => p.class === 'workhorse')[0];
    let insight = `${periodName}: ${formatCount(t.star)} star(s), ${formatCount(t.workhorse)} workhorse(s), ${formatCount(t.puzzle)} puzzle(s) and ${formatCount(t.dog)} dog(s) among ${formatCount(t.products)} products sold.`;
    if (top) insight += ` Top star: ${top.name} (${money(top.profit)} profit).`;
    if (horse)
      insight += ` Biggest workhorse: ${horse.name}, sells well at ${money(horse.unitMargin)} a unit; a small price rise or a cheaper recipe would lift it.`;
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Menu Engineering',
        fileName: `menu-engineering_${from}_${to}`,
        metadata: {
          Report: 'Menu Engineering',
          Period: periodName,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          Groups:
            data.group === 'all'
              ? 'across all products'
              : 'within each category',
          Rule: 'sells well: share of its group’s units ≥ 70% of an equal share; earns well: margin a unit ≥ the group’s average',
          Sales: `${data.basis?.tax === 'net' ? 'Net (excluding tax)' : 'Gross (including tax)'}, ${data.basis?.discounts === 'exclude' ? 'after' : 'before'} cash discounts`,
          Generated: new Date().toLocaleString(),
        },
        data: rows.map((p) => ({
          Product: p.name,
          Category: p.category?.name || '',
          Group: CLASS_STYLE[p.class]?.label || '',
          Units: p.quantity,
          'Share of its group (%)': p.share,
          'Price a unit': p.unitPrice,
          'Cost a unit': p.unitCost,
          'Margin a unit': p.unitMargin,
          'Margin (%)': p.marginPct ?? '',
          Profit: p.profit,
        })),
        totals: {
          Product: 'Total',
          Category: '',
          Group: '',
          Units: t.quantity,
          'Share of its group (%)': '',
          'Price a unit': '',
          'Cost a unit': '',
          'Margin a unit': '',
          'Margin (%)': t.marginPct ?? '',
          Profit: t.profit,
        },
      },
    });
  }, [data, rows, money, periodName, branchIds, from, to, onLoaded]);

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
  const segment = (on, color = 'bg-brand-green') =>
    `px-3 py-1.5 rounded-md text-sm ${on ? `${color} text-white` : 'text-text-gray hover:bg-gray-shadow10'}`;
  const profitOf = (cls) =>
    data.products
      .filter((p) => p.class === cls)
      .reduce((s, p) => s + p.profit, 0);
  const maxX = Math.max(10, ...points.map((p) => p.x)) * 1.1;
  const ys = points.map((p) => p.y);
  const minY = Math.min(0, ...ys, shownGroup?.marginCut ?? 0);
  const maxY = Math.max(1, ...ys, shownGroup?.marginCut ?? 0) * 1.1;

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      {data.shiftFilter && (
        <p className="mx-3 sm:mx-5 rounded-lg border border-brand-blue/30 bg-blue-50 px-3 py-2 text-xs text-text-black">
          <span className="font-semibold">Chosen shifts only:</span> the
          products sold on them.
        </p>
      )}
      <BasisNotice
        basis={data.basis}
        money={money}
        showDiscounts={false}
        taxNote={`${net ? 'sales excluding tax' : "sales including each product's own tax and its share of VAT"}, ${afterDiscounts ? 'after' : 'before'} cash discounts. Cost by the recipes, at the batches' cost.`}
      />

      {/* the four groups */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
        {CLASS_ORDER.map((cls) => {
          const style = CLASS_STYLE[cls];
          const on = only === cls;
          return (
            <button
              key={cls}
              type="button"
              onClick={() => setOnly(on ? null : cls)}
              aria-pressed={on}
              className={`text-left rounded-xl border border-gray-border border-l-4 ${CARD_TONE[cls]} p-3 flex flex-col gap-1 shadow-sm hover:bg-gray-shadow10 ${on ? 'ring-2 ring-brand-green' : ''}`}
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold">
                <span style={{ color: style.color }} aria-hidden>
                  {style.symbol}
                </span>
                {style.plural}
              </span>
              <span className="text-2xl font-bold">{formatCount(t[cls])}</span>
              <span className="text-xs text-text-gray">
                {style.what} · {money(profitOf(cls))} profit
              </span>
            </button>
          );
        })}
      </section>

      {/* the chart */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Sales against margin</h3>
          <div
            className="flex rounded-lg border border-gray-border p-0.5"
            role="group"
            aria-label="Compare products"
          >
            <button
              type="button"
              onClick={() => {
                setGroup('category');
                setChartKey(null);
              }}
              aria-pressed={group === 'category'}
              className={segment(group === 'category')}
            >
              Within each category
            </button>
            <button
              type="button"
              onClick={() => {
                setGroup('all');
                setChartKey(null);
              }}
              aria-pressed={group === 'all'}
              className={segment(group === 'all')}
            >
              All products
            </button>
          </div>
        </div>
        {data.group === 'category' && data.groups.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            {data.groups.map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => setChartKey(g.key)}
                aria-pressed={shownGroup?.key === g.key}
                className={`rounded-full border px-3 py-1 text-xs ${shownGroup?.key === g.key ? 'border-brand-green bg-green-shadow7 text-brand-green font-semibold' : 'border-gray-border text-text-gray hover:bg-gray-shadow10'}`}
              >
                {g.name} ({formatCount(g.products)})
              </button>
            ))}
          </div>
        )}
        {!points.length ? (
          <p className="text-sm text-text-gray py-8 text-center">
            Nothing sold in this period has a cost recorded yet.
          </p>
        ) : (
          <div className="relative h-80 w-full">
            {/* the quadrants' names */}
            <span className="absolute left-20 top-1 text-xs text-text-gray z-10">
              {CLASS_STYLE.puzzle.symbol} Puzzles
            </span>
            <span className="absolute right-4 top-1 text-xs text-text-gray z-10">
              Stars {CLASS_STYLE.star.symbol}
            </span>
            <span className="absolute left-20 bottom-10 text-xs text-text-gray z-10">
              {CLASS_STYLE.dog.symbol} Dogs
            </span>
            <span className="absolute right-4 bottom-10 text-xs text-text-gray z-10">
              Workhorses {CLASS_STYLE.workhorse.symbol}
            </span>
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 20, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="x"
                  name="Share of units"
                  domain={[0, Math.ceil(maxX)]}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                  label={{
                    value: 'Share of its group’s units sold',
                    position: 'insideBottom',
                    offset: -2,
                    fontSize: 11,
                  }}
                  height={40}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name="Margin a unit"
                  domain={[minY, maxY]}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => money(v, { compact: true })}
                  width={64}
                />
                <ZAxis range={[80, 80]} />
                <ReferenceLine y={0} stroke="#374151" strokeWidth={1.5} />
                <ReferenceLine
                  x={shownGroup?.popularityCut}
                  stroke="#6B7280"
                  strokeDasharray="5 4"
                  label={{
                    value: `sells well from ${pct(shownGroup?.popularityCut)}`,
                    position: 'insideTopLeft',
                    fontSize: 10,
                    fill: '#6B7280',
                  }}
                />
                <ReferenceLine
                  y={shownGroup?.marginCut}
                  stroke="#6B7280"
                  strokeDasharray="5 4"
                  label={{
                    value: `average ${money(shownGroup?.marginCut)}`,
                    position: 'insideBottomRight',
                    fontSize: 10,
                    fill: '#6B7280',
                  }}
                />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    const p = active && payload?.[0]?.payload;
                    if (!p) return null;
                    return (
                      <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md">
                        <p className="font-semibold">{p.name}</p>
                        <p>
                          <ClassChip value={p.class} />
                        </p>
                        <p>
                          {formatCount(p.quantity)} sold · {pct(p.share)} of the
                          group
                        </p>
                        <p>
                          {money(p.unitMargin)} margin a unit (
                          {pct(p.marginPct)})
                        </p>
                        <p className="text-text-gray">Click to try it</p>
                      </div>
                    );
                  }}
                />
                <Scatter
                  data={points}
                  shape={<Marker />}
                  onClick={(p) => setTrying(p?.payload || p)}
                  className="cursor-pointer"
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-gray">
          {CLASS_ORDER.map((cls) => (
            <li key={cls}>
              <span style={{ color: CLASS_STYLE[cls].color }} aria-hidden>
                {CLASS_STYLE[cls].symbol}
              </span>{' '}
              <span className="font-medium text-text-black">
                {CLASS_STYLE[cls].plural}
              </span>
              : {CLASS_STYLE[cls].action}
            </li>
          ))}
        </ul>
      </section>

      {/* the products */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">
            {only ? CLASS_STYLE[only].plural : 'Every product'}
          </h3>
          {only && (
            <button
              type="button"
              onClick={() => setOnly(null)}
              className="text-xs text-brand-blue hover:underline"
            >
              Show every product
            </button>
          )}
        </div>
        {!rows.length ? (
          <p className="text-sm text-text-gray py-6 text-center">
            No products here.
          </p>
        ) : (
          <div className="max-h-[65vh] overflow-auto rounded-lg border border-gray-border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-shadow10 z-10">
                <tr>
                  <th className={`${th} text-left`}>Product</th>
                  <th className={`${th} text-left`}>Group</th>
                  <th className={`${th} text-right`}>Units</th>
                  <th className={`${th} text-right`}>Share</th>
                  <th className={`${th} text-right`}>Price</th>
                  <th className={`${th} text-right`}>Cost</th>
                  <th className={`${th} text-right`}>Margin</th>
                  <th className={`${th} text-right`}>Margin %</th>
                  <th className={`${th} text-right`}>Profit</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr
                    key={p._id}
                    className="border-t border-gray-border align-top"
                  >
                    <td className={`${td} max-w-[240px]`}>
                      <span className="font-medium truncate block">
                        {p.name}
                      </span>
                      <span className="block text-[11px] text-text-gray">
                        {p.category?.name || 'Uncategorised'}
                      </span>
                      {p.noCostQuantity > 0 && (
                        <span className="block text-[11px] text-amber-700">
                          no cost on {formatCount(p.noCostQuantity)} unit(s)
                        </span>
                      )}
                    </td>
                    <td className={td}>
                      <ClassChip value={p.class} />
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(p.quantity)}
                    </td>
                    <td className={`${td} text-right text-text-gray`}>
                      {pct(p.share)}
                    </td>
                    <td className={`${td} text-right`}>{money(p.unitPrice)}</td>
                    <td className={`${td} text-right`}>{money(p.unitCost)}</td>
                    <td
                      className={`${td} text-right font-semibold ${p.unitMargin < 0 ? 'text-error' : ''}`}
                    >
                      {money(p.unitMargin)}
                    </td>
                    <td className={`${td} text-right`}>{pct(p.marginPct)}</td>
                    <td className={`${td} text-right`}>{money(p.profit)}</td>
                    <td className={td}>
                      <button
                        type="button"
                        onClick={() => setTrying(p)}
                        className="flex items-center gap-1 rounded-md border border-gray-border px-2 py-1 text-xs hover:bg-gray-shadow10"
                      >
                        <FaFlask className="text-brand-blue" /> Try
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-text-gray">
          Price, cost and margin are a unit&apos;s, on average over the period.
          Share is of the units its{' '}
          {data.group === 'all' ? 'products' : 'category'} sold.
          {data.unclassified.length > 0 &&
            ` Left out (no cost recorded, so no margin to judge): ${data.unclassified.map((p) => p.name).join(', ')}.`}
        </p>
      </section>

      {/* what if a material costs more */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <h3 className="font-semibold">What if a material costs more?</h3>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <select
            value={whatIf.material}
            onChange={(e) =>
              setWhatIf((w) => ({ ...w, material: e.target.value }))
            }
            className="rounded-md border border-gray-border px-2 py-1.5 bg-white"
            aria-label="Material"
          >
            <option value="">Choose a material</option>
            {data.materials.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
                {m.isGroup ? ' (prepared)' : ''}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1">
            changes by
            <input
              type="number"
              step="any"
              value={whatIf.percent}
              onChange={(e) =>
                setWhatIf((w) => ({ ...w, percent: e.target.value }))
              }
              className="w-20 rounded-md border border-gray-border px-2 py-1.5"
              aria-label="Change in %"
            />
            %
          </label>
          {material && material.latestCost !== null && (
            <span className="text-xs text-text-gray">
              latest cost {money(material.latestCost)} →{' '}
              {money(material.latestCost * (1 + change / 100))} a{' '}
              {material.unit || 'unit'}
            </span>
          )}
        </div>
        {material && material.latestCost === null && (
          <p className="text-sm text-amber-700">
            {material.name} has no cost yet, so its change cannot be worked out.
          </p>
        )}
        {impact && (
          <>
            <p className="text-sm">
              At the period&apos;s sales, profit would{' '}
              {impact.total <= 0 ? 'fall' : 'rise'} by{' '}
              <span
                className={`font-semibold ${impact.total < 0 ? 'text-error' : 'text-green-700'}`}
              >
                {money(Math.abs(impact.total))}
              </span>{' '}
              across {formatCount(impact.list.length)} product(s).
            </p>
            <div className="max-h-[50vh] overflow-auto rounded-lg border border-gray-border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-shadow10 z-10">
                  <tr>
                    <th className={`${th} text-left`}>Product</th>
                    <th className={`${th} text-right`}>Uses a unit</th>
                    <th className={`${th} text-right`}>Margin now</th>
                    <th className={`${th} text-right`}>Margin then</th>
                    <th className={`${th} text-right`}>Profit change</th>
                    <th className={`${th} text-left`}>Group</th>
                  </tr>
                </thead>
                <tbody>
                  {impact.list.map((p) => (
                    <tr key={p._id} className="border-t border-gray-border">
                      <td className={`${td} font-medium`}>{p.name}</td>
                      <td className={`${td} text-right`}>
                        {formatCount(p.perUnit)} {material.unit}
                      </td>
                      <td className={`${td} text-right`}>
                        {money(p.unitMargin)}
                      </td>
                      <td
                        className={`${td} text-right font-semibold ${p.margin < 0 ? 'text-error' : ''}`}
                      >
                        {money(p.margin)}
                      </td>
                      <td
                        className={`${td} text-right ${p.profitChange < 0 ? 'text-error' : 'text-green-700'}`}
                      >
                        {p.profitChange >= 0 ? '+' : ''}
                        {money(p.profitChange)}
                      </td>
                      <td className={td}>
                        <span className="flex items-center gap-1">
                          <ClassChip value={p.class} />
                          {p.next !== p.class && (
                            <>
                              → <ClassChip value={p.next} />
                            </>
                          )}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className="text-xs text-text-gray">
          From the material&apos;s latest cost, through the prepared materials
          made with it too, at what each product used in the period. Shelf
          prices stay as they are, so the change comes off the margin.
        </p>
      </section>

      {trying && (
        <Playground
          row={trying}
          group={groupOf.get(trying.groupKey) || { marginCut: 0 }}
          branches={branchList}
          onClose={() => setTrying(null)}
        />
      )}
    </div>
  );
};

export default MenuEngineering;
