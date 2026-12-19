'use client';
import React, { useCallback, useEffect, useState } from 'react';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchPendingOrdersService } from '@/services/reportServices';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';
import { duration } from '../speed-of-service/SpeedOfService';

/*
  Operations Reports > "Pending orders" (Plus: 'operational_reports'): orders parked at the till
  and what became of them, from the till's log (parks, returns, deletions, clearing) and the sales
  made: sold, deleted, cleared after coming back, left parked (over 2 hours) or never sold. How
  long orders stay parked, how many customers were served meanwhile, and the effect on service
  time (controllers/operationalReportController.js pendingOrdersReport).
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const GOOD = '#16A34A';
const BAD = '#DC2626';
const NEUTRAL = '#6B7280';
const BAR = '#2563EB';
const TABS = [
  { key: 'bySeller', label: 'Staff' },
  { key: 'byHour', label: 'Hour' },
  { key: 'byBranch', label: 'Branch' },
];
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`;
const toneOf = (o) => (o.lost ? BAD : o.key === 'stillParked' ? NEUTRAL : GOOD);

const Kpi = ({ label, value, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

// a row with a bar: label, bar (share of the largest), figure
const BarRow = ({ label, note, share, color, figure }) => (
  <li className="flex items-center gap-3">
    <span className="w-52 shrink-0">
      {label}
      {note && <span className="block text-xs text-text-gray">{note}</span>}
    </span>
    <div className="h-2.5 flex-1 rounded-full bg-gray-shadow10 overflow-hidden">
      <div
        className="h-full rounded-full"
        style={{ width: `${share}%`, background: color }}
      />
    </div>
    <span className="w-40 shrink-0 text-right">{figure}</span>
  </li>
);

const PendingOrders = ({ filters, onLoaded }) => {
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
    fetchPendingOrdersService(JSON.parse(requestKey)).then((response) => {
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
    let insight = t.orders
      ? `${periodName}${sellerName ? `, ${sellerName}` : ''}: ${formatCount(t.orders)} order(s) were parked (${pct(t.parkedRate)} of orders), for ${duration(t.averageParked)} on average; ${formatCount(t.servedMeanwhile)} other customer(s) were served meanwhile.`
      : `${periodName}: no orders were parked.`;
    if (t.lost) {
      insight += ` ${formatCount(t.lost)} parked order(s) were never sold (${money(t.lostValue)}, ${pct(t.lostRate)} of parked orders).`;
    }
    const worst = data.bySeller
      .filter((s) => s.orders >= 5 && s.lost > 0)
      .sort((a, b) => b.lostRate - a.lostRate)[0];
    if (worst && data.bySeller.length > 1) {
      insight += ` Most lost: ${worst.name}, ${pct(worst.lostRate)} of their parked orders.`;
    }
    const row = (name, g) => ({
      [TABS.find((x) => x.key === 'bySeller').label]: name,
      'Orders parked': g.orders,
      Parks: g.parks,
      'Average parked (s)': g.averageParked ?? '',
      'Longest parked (s)': g.longestParked ?? '',
      'Served meanwhile': g.servedMeanwhile,
      Sold: g.sold,
      Lost: g.lost,
      'Lost value': g.lostValue,
      'Lost (%)': g.lostRate ?? '',
    });
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Pending orders',
        fileName: `pending-orders_${from}_${to}`,
        metadata: {
          Report: 'Pending orders',
          Period: periodName,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          ...(sellerName ? { Staff: sellerName } : {}),
          Lost: 'deleted while parked, cleared after coming back, left parked over 2 hours, or brought back and never sold',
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
  const mostOutcome = Math.max(...data.outcomes.map((o) => o.orders), 1);
  const mostParks = Math.max(...data.parkedFor.map((b) => b.parks), 1);
  const logStartsLate =
    !data.logSince || new Date(data.logSince) > new Date(`${from}T00:00:00`);
  const s = data.speed;
  const slowest = Math.max(
    s.parked.withParked || 0,
    s.parked.serving || 0,
    s.notParked.serving || 0,
    1
  );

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
          Who parked the order, at the time it was parked.
        </p>
      </div>

      {logStartsLate && (
        <p className="mx-3 sm:mx-5 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black">
          {data.logSince
            ? `The tills started keeping this log on ${new Date(data.logSince).toLocaleString()}: orders parked before then are not included.`
            : 'No till has sent its log yet: parked orders show here once the tills are updated and used.'}
        </p>
      )}

      {t.orders === 0 ? (
        <p className="text-sm text-text-gray py-10 text-center">
          No orders were parked in this period.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
            <Kpi
              label="Orders parked"
              value={formatCount(t.orders)}
              note={`${pct(t.parkedRate)} of orders · ${formatCount(t.reparked)} parked more than once`}
            />
            <Kpi
              label="Average time parked"
              value={duration(t.averageParked)}
              note={`Median ${duration(t.medianParked)} · longest ${duration(t.longestParked)}`}
            />
            <Kpi
              label="Never sold"
              value={
                <span style={{ color: t.lost ? BAD : undefined }}>
                  {formatCount(t.lost)} · {money(t.lostValue)}
                </span>
              }
              note={`${pct(t.lostRate)} of parked orders`}
            />
            <Kpi
              label="Served meanwhile"
              value={formatCount(t.servedMeanwhile)}
              note="Other customers the cashier served while an order was parked"
            />
          </section>

          <section className="mx-3 sm:mx-5 grid lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
              <h3 className="font-semibold">What became of them</h3>
              <ul className="flex flex-col gap-2 text-sm">
                {data.outcomes.map((o) => (
                  <BarRow
                    key={o.key}
                    label={o.label}
                    note={o.lost ? 'Lost' : null}
                    share={(o.orders / mostOutcome) * 100}
                    color={toneOf(o)}
                    figure={`${formatCount(o.orders)} · ${money(o.value)}`}
                  />
                ))}
              </ul>
              <p className="text-xs text-text-gray">
                Left parked: still parked over 2 hours after it was parked (the
                till lets parked orders go after 2 hours idle, or when the
                browser is closed).
              </p>
            </div>

            <div className="rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
              <h3 className="font-semibold">How long orders stay parked</h3>
              <ul className="flex flex-col gap-2 text-sm">
                {data.parkedFor.map((b) => (
                  <BarRow
                    key={b.key}
                    label={b.label}
                    share={(b.parks / mostParks) * 100}
                    color={BAR}
                    figure={`${formatCount(b.parks)} park(s)`}
                  />
                ))}
              </ul>
              <p className="text-xs text-text-gray">
                Each park until the order came back or was deleted. Orders still
                or left parked are not timed.
              </p>
            </div>
          </section>

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
            <div>
              <h3 className="font-semibold">Effect on service time</h3>
              <p className="text-xs text-text-gray">
                Sales paid in the period, timed as in Speed of service.
              </p>
            </div>
            <ul className="flex flex-col gap-2 text-sm">
              <BarRow
                label="Parked sales, start to paid"
                note={`${formatCount(s.parked.sales)} sale(s), time parked included`}
                share={((s.parked.withParked || 0) / slowest) * 100}
                color={NEUTRAL}
                figure={duration(s.parked.withParked)}
              />
              <BarRow
                label="Parked sales, serving only"
                note="Time parked left out"
                share={((s.parked.serving || 0) / slowest) * 100}
                color={BAR}
                figure={duration(s.parked.serving)}
              />
              <BarRow
                label="Sales not parked"
                note={`${formatCount(s.notParked.sales)} sale(s)`}
                share={((s.notParked.serving || 0) / slowest) * 100}
                color={BAR}
                figure={duration(s.notParked.serving)}
              />
            </ul>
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
                  <th className={`${th} text-right`}>Orders</th>
                  <th className={`${th} text-right`}>Parks</th>
                  <th className={`${th} text-right`}>Average parked</th>
                  <th className={`${th} text-right`}>Longest</th>
                  <th className={`${th} text-right`}>Served meanwhile</th>
                  <th className={`${th} text-right`}>Sold</th>
                  <th className={`${th} text-right`}>Never sold</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r._id || r.hour}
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
                      {formatCount(r.orders)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(r.parks)}
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {duration(r.averageParked)}
                    </td>
                    <td className={`${td} text-right`}>
                      {duration(r.longestParked)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(r.servedMeanwhile)}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(r.sold)}
                    </td>
                    <td className={`${td} text-right`}>
                      <span style={{ color: r.lost ? BAD : undefined }}>
                        {formatCount(r.lost)} ({pct(r.lostRate)})
                      </span>
                      {r.lost > 0 && (
                        <span className="block text-xs text-text-gray">
                          {money(r.lostValue)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {tab === 'byHour' && (
              <p className="px-3 py-2 text-xs text-text-gray">
                The hour the order was first parked ({data.timezone} time).
              </p>
            )}
          </section>

          {data.lost.length > 0 && (
            <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
              <h3 className="font-semibold px-3 sm:px-4 pt-3">
                Parked orders never sold
                {data.lost.length < t.lost
                  ? ` (latest ${data.lost.length} of ${formatCount(t.lost)})`
                  : ''}
              </h3>
              <table className="w-full text-sm mt-2">
                <thead className="bg-gray-shadow10 text-left">
                  <tr>
                    <th className={th}>Parked</th>
                    <th className={th}>Branch</th>
                    <th className={th}>Staff</th>
                    <th className={th}>Products</th>
                    <th className={`${th} text-right`}>Value</th>
                    <th className={th}>What happened</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lost.map((o) => (
                    <tr
                      key={o.orderId}
                      className="border-t border-gray-border align-top"
                    >
                      <td className={td}>
                        {new Date(o.at).toLocaleString()}
                        {o.parks > 1 && (
                          <span className="block text-xs text-text-gray">
                            Parked {o.parks} times
                          </span>
                        )}
                      </td>
                      <td className={td}>{o.branch.name}</td>
                      <td className={td}>{o.seller}</td>
                      <td className="px-3 py-2 text-xs">
                        {o.items
                          .map((i) => `${i.quantity} × ${i.name}`)
                          .join(', ') || '-'}
                      </td>
                      <td className={`${td} text-right font-medium`}>
                        {money(o.value)}
                      </td>
                      <td className={td}>{o.outcomeLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default PendingOrders;
