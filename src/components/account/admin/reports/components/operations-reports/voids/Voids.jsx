'use client';
import React, { useCallback, useEffect, useState } from 'react';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchVoidsService } from '@/services/reportServices';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  Operations Reports > "Voids" (Pro: 'void_reports'): what was taken off orders at the till before
  they were paid, from the till's log: lines removed, quantities reduced, carts cleared and parked
  orders deleted, at shelf price. A correction is a void on an order that was still sold; a whole
  order is one cleared or deleted and never sold. By staff (against their own sales), product,
  hour and branch (controllers/operationalReportController.js voidsReport).
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const BAR = '#DC2626';
const TABS = [
  { key: 'bySeller', label: 'Staff' },
  { key: 'byProduct', label: 'Product' },
  { key: 'byHour', label: 'Hour' },
  { key: 'byBranch', label: 'Branch' },
];
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`;

const Kpi = ({ label, value, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const Voids = ({ filters, onLoaded }) => {
  const { from, to, branchIds, exclude } = filters;
  const shifts = exclude?.shifts;
  const [seller, setSeller] = useState('');
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    exclude: shifts?.length ? { shifts } : null,
    seller: seller || null,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [tab, setTab] = useState('bySeller');
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchVoidsService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const money = useCallback(
    (value) => formatMoney(value, data?.currency),
    [data?.currency]
  );
  const periodName = rangeLabel(from, to);
  const sellerName = data?.sellers?.find((s) => s._id === data.seller)?.name;

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    let insight = t.voids
      ? `${periodName}${sellerName ? `, ${sellerName}` : ''}: ${money(t.value)} was voided at the tills (${pct(t.valueShare)} of sales) in ${formatCount(t.voids)} void(s); ${formatCount(t.wholeOrders)} whole order(s) were cleared or deleted and never sold.`
      : `${periodName}: nothing was voided at the tills.`;
    const top = data.bySeller.filter((s) => s.salesOrders >= 10)[0];
    const others = data.bySeller.filter(
      (s) => s !== top && s.valueShare !== null
    );
    if (top && others.length) {
      const avgShare =
        others.reduce((s, x) => s + x.valueShare, 0) / others.length;
      if (top.valueShare > avgShare * 2) {
        insight += ` ${top.name} voided ${pct(top.valueShare)} of their sales, against ${pct(avgShare)} for the others on average.`;
      }
    }
    const product = data.byProduct[0];
    if (product) {
      insight += ` Most voided product: ${product.name} (${formatCount(product.units)} unit(s), ${money(product.value)}).`;
    }
    const row = (name, g) => ({
      Staff: name,
      Voids: g.voids,
      Units: g.units,
      'Value voided': g.value,
      Sales: g.sales ?? '',
      'Of sales (%)': g.valueShare ?? '',
      Corrections: g.corrections,
      'Whole orders': g.wholeOrders,
      'Orders with a void (%)': g.ordersShare ?? '',
    });
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Voids',
        fileName: `voids_${from}_${to}`,
        metadata: {
          Report: 'Voids',
          Period: periodName,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          ...(sellerName ? { Staff: sellerName } : {}),
          Voids:
            'lines removed, quantities reduced, carts cleared and parked orders deleted, before payment, at shelf price',
          'Not voids':
            'scheduled orders put back off the cart; orders left parked (see Pending orders)',
          'Log since': data.logSince
            ? new Date(data.logSince).toLocaleString()
            : 'no till log yet',
          Generated: new Date().toLocaleString(),
        },
        data: data.bySeller.map((s) => row(s.name, s)),
        totals: row('Total', t),
      },
    });
  }, [data, money, periodName, sellerName, branchIds, from, to, onLoaded]);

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
  const rows = data[tab] || [];
  const mostKind = Math.max(...data.byKind.map((k) => k.value), 1);
  const logStartsLate =
    !data.logSince || new Date(data.logSince) > new Date(`${from}T00:00:00`);
  const withSales = tab === 'bySeller' || tab === 'byBranch';

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}
      <div className="flex flex-wrap items-center gap-3 px-3 sm:px-5">
        <label className="flex items-center gap-2 text-sm">
          <span className="text-text-gray">Staff</span>
          <select
            value={seller}
            onChange={(e) => setSeller(e.target.value)}
            className="rounded-md border border-gray-border px-2 py-1.5 text-sm"
          >
            <option value="">Everyone</option>
            {data.sellers.map((x) => (
              <option key={x._id} value={x._id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-text-gray">
          Taken off orders at the till before payment, at shelf price.
        </p>
      </div>

      {logStartsLate && (
        <p className="mx-3 sm:mx-5 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black">
          {data.logSince
            ? `The tills started keeping this log on ${new Date(data.logSince).toLocaleString()}: voids before then are not included.`
            : 'No till has sent its log yet: voids show here once the tills are updated and used.'}
        </p>
      )}

      {t.voids === 0 ? (
        <p className="text-sm text-text-gray py-10 text-center">
          Nothing was voided in this period.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
            <Kpi
              label="Value voided"
              value={money(t.value)}
              note={`${pct(t.valueShare)} of sales (${money(t.sales)})`}
            />
            <Kpi
              label="Voids"
              value={formatCount(t.voids)}
              note={`${formatCount(t.units)} unit(s) taken off`}
            />
            <Kpi
              label="Orders with a void"
              value={formatCount(t.orders)}
              note={`${pct(t.ordersShare)} of orders`}
            />
            <Kpi
              label="Whole orders voided"
              value={formatCount(t.wholeOrders)}
              note={`Cleared or deleted, never sold · ${formatCount(t.corrections)} correction(s) on sold orders`}
            />
          </section>

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
            <h3 className="font-semibold">How it was voided</h3>
            <ul className="flex flex-col gap-2 text-sm">
              {data.byKind.map((k) => (
                <li key={k.key} className="flex items-center gap-3">
                  <span className="w-48 shrink-0">
                    {k.label}
                    <span className="block text-xs text-text-gray">
                      {formatCount(k.voids)} time(s) · {formatCount(k.units)}{' '}
                      unit(s)
                    </span>
                  </span>
                  <div className="h-2.5 flex-1 rounded-full bg-gray-shadow10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(k.value / mostKind) * 100}%`,
                        background: BAR,
                      }}
                    />
                  </div>
                  <span className="w-28 shrink-0 text-right font-medium">
                    {money(k.value)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-text-gray">
              Not counted: scheduled orders put back off the cart (they stay
              scheduled), and orders left parked (see Pending orders).
            </p>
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
                    {TABS.find((x) => x.key === tab).label}
                  </th>
                  <th className={`${th} text-right`}>
                    {tab === 'byProduct' ? 'Times' : 'Voids'}
                  </th>
                  <th className={`${th} text-right`}>Units</th>
                  <th className={`${th} text-right`}>Value voided</th>
                  {withSales && (
                    <th className={`${th} text-right`}>Of their sales</th>
                  )}
                  {tab !== 'byProduct' && (
                    <>
                      <th className={`${th} text-right`}>Corrections</th>
                      <th className={`${th} text-right`}>Whole orders</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r._id || r.hour || r.name}
                    className="border-t border-gray-border"
                  >
                    <td className="px-3 py-2">
                      <p className="font-medium">
                        {tab === 'byHour' ? hourLabel(r.hour) : r.name}
                      </p>
                      {r.staffId && (
                        <p className="text-xs text-text-gray">{r.staffId}</p>
                      )}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(tab === 'byProduct' ? r.times : r.voids)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(r.units)}
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {money(r.value)}
                    </td>
                    {withSales && (
                      <td className={`${td} text-right`}>
                        {pct(r.valueShare)}
                        <span className="block text-xs text-text-gray">
                          of {money(r.sales)}
                        </span>
                      </td>
                    )}
                    {tab !== 'byProduct' && (
                      <>
                        <td className={`${td} text-right`}>
                          {formatCount(r.corrections)}
                        </td>
                        <td className={`${td} text-right`}>
                          {formatCount(r.wholeOrders)}
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-3 py-2 text-xs text-text-gray">
              {tab === 'byProduct'
                ? 'Every line voided: removed, reduced, or in a cart cleared or a parked order deleted (top 50 by value).'
                : tab === 'byHour'
                  ? `The hour it was voided (${data.timezone} time).`
                  : 'Correction: a void on an order that was still sold. Whole order: cleared or deleted and never sold.'}
            </p>
          </section>

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
            <h3 className="font-semibold px-3 sm:px-4 pt-3">
              Latest voids
              {data.recent.length < t.voids
                ? ` (${data.recent.length} of ${formatCount(t.voids)})`
                : ''}
            </h3>
            <table className="w-full text-sm mt-2">
              <thead className="bg-gray-shadow10 text-left">
                <tr>
                  <th className={th}>When</th>
                  <th className={th}>Branch</th>
                  <th className={th}>Staff</th>
                  <th className={th}>What</th>
                  <th className={th}>Products</th>
                  <th className={`${th} text-right`}>Value</th>
                  <th className={th}>Order</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((v) => (
                  <tr
                    key={v._id}
                    className="border-t border-gray-border align-top"
                  >
                    <td className={td}>{new Date(v.at).toLocaleString()}</td>
                    <td className={td}>{v.branch.name}</td>
                    <td className={td}>{v.seller}</td>
                    <td className={td}>{v.kindLabel}</td>
                    <td className="px-3 py-2 text-xs">
                      {v.items
                        .map((i) => `${i.quantity} × ${i.name}`)
                        .join(', ') || '-'}
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {money(v.value)}
                    </td>
                    <td className={td}>{v.sold ? 'Sold' : 'Not sold'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
};

export default Voids;
