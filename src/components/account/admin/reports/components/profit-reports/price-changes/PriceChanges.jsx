'use client';
import React, {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FaChevronDown, FaChevronRight } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import {
  fetchPriceChangeCompareService,
  fetchPriceChangeReportService,
} from '@/services/reportServices';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  Profit Reports > "Price-change impact" (Premium: 'profit_insights'): the supplier cost, tax and
  price changes in the period, and what each is worth to the margin a month at today's sales
  (controllers/priceChangeController.js). An event opens to the products it touched, and to their
  real margins in the 28 days before and after it.
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const UP = '#16A34A';
const DOWN = '#DC2626';
const TOP_EVENTS = 10;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const FILTERS = [
  { key: 'all', label: 'All', kinds: ['cost', 'vat', 'productTax', 'price'] },
  { key: 'cost', label: 'Supplier costs', kinds: ['cost'] },
  { key: 'tax', label: 'Tax', kinds: ['vat', 'productTax'] },
  { key: 'price', label: 'Your prices', kinds: ['price'] },
];
const KIND_LABEL = {
  cost: 'Supplier cost',
  vat: 'Tax rate',
  productTax: 'Product tax',
  price: 'Your price',
};
const day = (d) =>
  new Date(d).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const keyOf = (e, i) => `${e.kind}|${e.at}|${e.name}|${i}`;

// up or down, never color alone
const Signed = ({ value, money }) => {
  if (!value) return <span className="text-text-gray">{money(0)}</span>;
  const up = value > 0;
  return (
    <span className="font-medium">
      <span style={{ color: up ? UP : DOWN }} aria-hidden>
        {up ? '▲' : '▼'}{' '}
      </span>
      {up ? '+' : '-'}
      {money(Math.abs(value))}
    </span>
  );
};

const Kpi = ({ label, value, note, money }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">
      <Signed value={value} money={money} />
    </span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

// before -> after figures of one product
const Side = ({ f, money }) =>
  f ? (
    <>
      <td className={td}>{formatCount(f.perDay)}</td>
      <td className={td}>{money(f.unitPrice)}</td>
      <td className={td}>{money(f.unitCost)}</td>
      <td className={`${td} font-medium`}>{money(f.unitMargin)}</td>
    </>
  ) : (
    <td className={`${td} text-text-gray`} colSpan={4}>
      None sold
    </td>
  );

const PriceChanges = ({ filters, onLoaded }) => {
  const { from, to, branchIds } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [kind, setKind] = useState('all');
  const [open, setOpen] = useState(null); // the event opened
  const [compare, setCompare] = useState({}); // event key -> { loading, data, error }
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchPriceChangeReportService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) {
        setData(response.data);
        setOpen(null);
        setCompare({});
      }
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
  const events = useMemo(() => {
    const kinds = FILTERS.find((f) => f.key === kind)?.kinds || [];
    return (data?.events || [])
      .map((e, i) => ({ ...e, key: keyOf(e, i) }))
      .filter((e) => kinds.includes(e.kind));
  }, [data, kind]);
  const chart = useMemo(
    () =>
      [...events]
        .filter((e) => Math.abs(e.impact) > 0)
        .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
        .slice(0, TOP_EVENTS)
        .map((e) => ({ ...e, label: `${e.name} · ${day(e.at).slice(0, -5)}` })),
    [events]
  );

  const changeText = useCallback(
    (e) => {
      if (e.kind === 'vat' || e.kind === 'productTax') {
        return `${e.from}% → ${e.to}%`;
      }
      const pct =
        e.change === null || e.change === undefined
          ? ''
          : ` (${e.change > 0 ? '+' : ''}${e.change}%)`;
      return `${money(e.from)} → ${money(e.to)}${pct}`;
    },
    [money]
  );

  const loadCompare = (e) => {
    setCompare((c) => ({ ...c, [e.key]: { loading: true } }));
    const scope = e.branches.map((b) => b._id);
    fetchPriceChangeCompareService({
      at: e.at,
      products: e.products.slice(0, 20).map((p) => p._id),
      branchIds: branchIds.length
        ? scope.filter((id) => branchIds.includes(id))
        : scope,
    }).then((response) =>
      setCompare((c) => ({
        ...c,
        [e.key]: {
          loading: false,
          data: response.data || null,
          error: response.error || null,
        },
      }))
    );
  };

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const all = data.events;
    const worst = [...all].sort((a, b) => a.impact - b.impact)[0];
    const tax = t.vat + t.productTax;
    let insight = `${periodName}: ${formatCount(t.events)} change(s), worth ${t.net < 0 ? '-' : '+'}${money(Math.abs(t.net))} a month to the margin at today's sales (supplier costs ${money(t.cost)}, tax ${money(tax)}, your prices ${money(t.price)}).`;
    if (worst && worst.impact < 0) {
      insight += ` The biggest hit: ${worst.name} on ${day(worst.at)}, ${money(worst.impact)} a month.`;
    }
    if (t.cost < 0 && t.price < -t.cost) {
      insight += ` Your price changes cover ${t.price > 0 ? Math.round((t.price / -t.cost) * 100) : 0}% of the supplier cost rises.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Price-change impact',
        fileName: `price-change-impact_${from}_${to}`,
        metadata: {
          Report: 'Price-change impact',
          Period: periodName,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          'A month':
            'units sold in the 28 days before the period’s end, scaled to 30 days',
          Prices: data.includesTax
            ? 'include tax: a tax change moves the price before tax'
            : 'before tax: customers pay a tax change',
          Generated: new Date().toLocaleString(),
        },
        data: events.map((e) => ({
          Date: day(e.at),
          Change: KIND_LABEL[e.kind],
          What: e.name,
          Detail: e.detail,
          Branches: e.branches.map((b) => b.name).join(', '),
          From: e.from,
          To: e.to,
          'Change (%)': e.change ?? '',
          'Products affected': e.products.length,
          'A month': e.impact,
        })),
        totals: {
          Date: 'Total',
          Change: '',
          What: '',
          Detail: '',
          Branches: '',
          From: '',
          To: '',
          'Change (%)': '',
          'Products affected': '',
          'A month': events.reduce((s, e) => s + e.impact, 0),
        },
      },
    });
  }, [data, events, money, periodName, branchIds, from, to, onLoaded]);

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
  const segment = (on) =>
    `px-3 py-1.5 rounded-md text-sm ${on ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`;
  const count = (kinds) =>
    data.events.filter((e) => kinds.includes(e.kind)).length;

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <p className="mx-3 sm:mx-5 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black">
        <span className="font-semibold">A month, at today&apos;s sales:</span>{' '}
        what each change does to the margin of a unit, times the units sold in
        the 28 days to {day(data.rate.to)}, scaled to 30 days.{' '}
        {data.includesTax
          ? 'Your prices include tax, so a tax change keeps the shelf price and moves what you keep.'
          : 'Your prices are before tax, so customers pay a tax change; it does not move your margin.'}
      </p>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
        <Kpi
          label="Supplier costs"
          value={t.cost}
          money={money}
          note={`${formatCount(count(['cost']))} change(s)`}
        />
        <Kpi
          label="Tax changes"
          value={r2(t.vat + t.productTax)}
          money={money}
          note={`${formatCount(count(['vat', 'productTax']))} change(s)`}
        />
        <Kpi
          label="Your price changes"
          value={t.price}
          money={money}
          note={`${formatCount(count(['price']))} change(s)`}
        />
        <Kpi
          label="Net a month"
          value={t.net}
          money={money}
          note="Everything together"
        />
      </section>

      <div className="flex flex-wrap gap-1 px-3 sm:px-5">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setKind(f.key)}
            aria-pressed={kind === f.key}
            className={segment(kind === f.key)}
          >
            {f.label} ({formatCount(count(f.kinds))})
          </button>
        ))}
      </div>

      {/* the biggest changes */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">The biggest changes, a month</h3>
          <span className="flex items-center gap-3 text-xs text-text-gray">
            <span>
              <span style={{ color: UP }} aria-hidden>
                ▲
              </span>{' '}
              Lifts the margin
            </span>
            <span>
              <span style={{ color: DOWN }} aria-hidden>
                ▼
              </span>{' '}
              Takes from it
            </span>
          </span>
        </div>
        {chart.length === 0 ? (
          <p className="text-sm text-text-gray py-8 text-center">
            {data.events.length
              ? 'None of these changes touched what sold lately.'
              : 'No cost, tax or price changes in this period.'}
          </p>
        ) : (
          <div className="w-full" style={{ height: 48 + chart.length * 34 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chart}
                layout="vertical"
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
                  dataKey="label"
                  width={170}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) =>
                    v.length > 28 ? `${v.slice(0, 27)}…` : v
                  }
                />
                <ReferenceLine x={0} stroke="#374151" strokeWidth={1.5} />
                <Tooltip
                  cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                  content={({ active, payload }) => {
                    const e = active && payload?.[0]?.payload;
                    if (!e) return null;
                    return (
                      <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md max-w-xs">
                        <p className="font-semibold">
                          {KIND_LABEL[e.kind]}: {e.name}
                        </p>
                        <p className="text-text-gray">
                          {day(e.at)} · {changeText(e)}
                        </p>
                        <p>
                          <Signed value={e.impact} money={money} /> a month ·{' '}
                          {formatCount(e.products.length)} product(s)
                        </p>
                        <p className="text-text-gray">{e.detail}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="impact" radius={4} maxBarSize={22}>
                  {chart.map((e) => (
                    <Cell key={e.key} fill={e.impact > 0 ? UP : DOWN} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* every change */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-shadow10 text-left">
            <tr>
              <th className={th} aria-label="Open" />
              <th className={th}>Date</th>
              <th className={th}>Change</th>
              <th className={th}>What</th>
              <th className={th}>Branches</th>
              <th className={th}>From → to</th>
              <th className={`${th} text-right`}>Products</th>
              <th className={`${th} text-right`}>A month</th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-3 py-6 text-center text-text-gray"
                >
                  No changes of this kind in the period.
                </td>
              </tr>
            )}
            {events.map((e) => {
              const isOpen = open === e.key;
              const cmp = compare[e.key];
              return (
                <Fragment key={e.key}>
                  <tr
                    className="border-t border-gray-border hover:bg-gray-shadow10 cursor-pointer"
                    onClick={() => setOpen(isOpen ? null : e.key)}
                  >
                    <td className={`${td} text-text-gray`}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={isOpen ? 'Close' : 'Open'}
                      >
                        {isOpen ? <FaChevronDown /> : <FaChevronRight />}
                      </button>
                    </td>
                    <td className={td}>{day(e.at)}</td>
                    <td className={td}>{KIND_LABEL[e.kind]}</td>
                    <td className="px-3 py-2">
                      <p className="font-medium">{e.name}</p>
                      <p className="text-xs text-text-gray">{e.detail}</p>
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {e.branches.map((b) => b.name).join(', ')}
                    </td>
                    <td className={td}>{changeText(e)}</td>
                    <td className={`${td} text-right`}>
                      {formatCount(e.products.length)}
                    </td>
                    <td className={`${td} text-right`}>
                      <Signed value={e.impact} money={money} />
                    </td>
                  </tr>
                  {isOpen && (
                    <tr className="bg-gray-shadow10/50">
                      <td colSpan={8} className="px-3 sm:px-6 py-3">
                        {e.products.length === 0 ? (
                          <p className="text-xs text-text-gray">
                            {e.kind === 'vat' || e.kind === 'productTax'
                              ? data.includesTax
                                ? 'None of the products it touches sold lately.'
                                : 'Customers pay it: your margin did not move.'
                              : 'None of the products it touches sold lately.'}
                          </p>
                        ) : (
                          <div className="flex flex-col gap-3">
                            <table className="w-full text-sm">
                              <thead className="text-left">
                                <tr>
                                  <th className={th}>Product</th>
                                  <th className={`${th} text-right`}>
                                    Units a month
                                  </th>
                                  <th className={`${th} text-right`}>
                                    Margin a unit
                                  </th>
                                  <th className={`${th} text-right`}>
                                    A month
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {e.products.map((p) => (
                                  <tr
                                    key={p._id}
                                    className="border-t border-gray-border"
                                  >
                                    <td className={td}>{p.name}</td>
                                    <td className={`${td} text-right`}>
                                      {formatCount(p.units)}
                                    </td>
                                    <td className={`${td} text-right`}>
                                      <Signed value={p.perUnit} money={money} />
                                    </td>
                                    <td className={`${td} text-right`}>
                                      <Signed value={p.impact} money={money} />
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>

                            {!cmp && (
                              <button
                                type="button"
                                onClick={() => loadCompare(e)}
                                className="self-start text-brand-blue text-sm hover:underline"
                              >
                                Real margins before and after
                              </button>
                            )}
                            {cmp?.loading && <Spinner />}
                            {cmp?.error && <ErrorInterface error={cmp.error} />}
                            {cmp?.data && (
                              <div className="flex flex-col gap-1 overflow-x-auto">
                                <p className="text-xs text-text-gray">
                                  What really sold, {cmp.data.days} days before
                                  ({day(cmp.data.before.from)} –{' '}
                                  {day(cmp.data.before.to)}) and after (to{' '}
                                  {day(cmp.data.after.to)}), cost by the
                                  recipes. Other things change too: read it with
                                  care.
                                </p>
                                <table className="w-full text-sm">
                                  <thead className="text-left">
                                    <tr>
                                      <th className={th} />
                                      <th className={th} colSpan={4}>
                                        Before
                                      </th>
                                      <th className={th} colSpan={4}>
                                        After
                                      </th>
                                    </tr>
                                    <tr>
                                      <th className={th}>Product</th>
                                      {['before', 'after'].map((s) => (
                                        <Fragment key={s}>
                                          <th className={th}>A day</th>
                                          <th className={th}>Price</th>
                                          <th className={th}>Cost</th>
                                          <th className={th}>Margin</th>
                                        </Fragment>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {cmp.data.products.map((p) => (
                                      <tr
                                        key={p._id}
                                        className="border-t border-gray-border"
                                      >
                                        <td className={td}>{p.name}</td>
                                        <Side f={p.before} money={money} />
                                        <Side f={p.after} money={money} />
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
        {data.truncated && (
          <p className="px-3 py-2 text-xs text-text-gray">
            The newest {formatCount(data.events.length)} of{' '}
            {formatCount(t.events)} changes; the totals count them all.
          </p>
        )}
      </section>
    </div>
  );
};

export default PriceChanges;
