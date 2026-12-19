'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import {
  fetchSpeedOfServiceService,
  saveSpeedTargetsService,
} from '@/services/reportServices';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  Operations Reports > "Speed of service" (Plus: 'operational_reports'): how long customers were
  served, from the first item added to paid, less any time the order was parked, against each
  branch's target (3 minutes unless changed). A scheduled order collected later is timed from when
  it was brought back to the till. Sales without the times, or with impossible ones, are counted
  but not measured (controllers/operationalReportController.js).
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const BAR = '#2563EB';
const GOOD = '#16A34A';
const BAD = '#DC2626';
const TABS = [
  { key: 'bySeller', label: 'Staff' },
  { key: 'byWeekday', label: 'Day of the week' },
  { key: 'byBasket', label: 'Basket size' },
];

// 125 -> '2m 05s', 45 -> '45s'
export const duration = (seconds) => {
  if (seconds === null || seconds === undefined) return '-';
  const s = Math.round(seconds);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const hourLabel = (h) => `${String(h).padStart(2, '0')}:00`;
const minutesText = (m) => `${m} min`;

const Kpi = ({ label, value, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

// slower is worse: an increase in time is shown red
const Change = ({ value, suffix, slowerIsUp = true, points = false }) => {
  if (value === null || value === undefined || value === 0) return null;
  const bad = slowerIsUp ? value > 0 : value < 0;
  return (
    <span style={{ color: bad ? BAD : GOOD }}>
      <span aria-hidden>{value > 0 ? '▲' : '▼'} </span>
      {Math.abs(value).toLocaleString('en', { maximumFractionDigits: 1 })}
      {points ? ' pts' : '%'} {suffix}
    </span>
  );
};

const WithinBar = ({ value }) => (
  <div className="flex items-center gap-2 justify-end">
    <div className="h-2 w-20 rounded-full bg-gray-shadow10 overflow-hidden">
      <div
        className="h-full rounded-full"
        style={{
          width: `${value || 0}%`,
          background: value >= 80 ? GOOD : value >= 50 ? '#D97706' : BAD,
        }}
      />
    </div>
    <span className="w-12 text-right">{pct(value)}</span>
  </div>
);

// payment time (checkout to paid) by the method the money was taken with
const PaymentTypes = ({ rows }) => {
  const longest = Math.max(...rows.map((r) => r.averagePayment || 0), 1);
  return (
    <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
      <div className="px-3 sm:px-4 pt-3">
        <h3 className="font-semibold">Payment time by payment type</h3>
        <p className="text-xs text-text-gray">
          From checkout to paid: the bill shows from checkout, so the customer
          can start paying before a method is tapped. Scheduled orders collected
          later are left out.
        </p>
      </div>
      <table className="w-full text-sm mt-2">
        <thead className="bg-gray-shadow10 text-left">
          <tr>
            <th className={th}>Paid by</th>
            <th className={`${th} text-right`}>Sales</th>
            <th className={th}>Average payment time</th>
            <th className={`${th} text-right`}>Median</th>
            <th className={`${th} text-right`}>Slowest</th>
            <th className={`${th} text-right`}>Whole service</th>
            <th className={`${th} text-right`}>Within target</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.method} className="border-t border-gray-border">
              <td className="px-3 py-2 font-medium">{r.label}</td>
              <td className={`${td} text-right`}>
                {formatCount(r.sales)}
                <span className="block text-xs text-text-gray">
                  {pct(r.share)}
                </span>
              </td>
              <td className={`${td} min-w-48`}>
                <div className="flex items-center gap-2">
                  <div className="h-2.5 flex-1 rounded-full bg-gray-shadow10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${((r.averagePayment || 0) / longest) * 100}%`,
                        background: BAR,
                      }}
                    />
                  </div>
                  <span className="w-16 text-right font-medium">
                    {duration(r.averagePayment)}
                  </span>
                </div>
              </td>
              <td className={`${td} text-right`}>
                {duration(r.medianPayment)}
              </td>
              <td className={`${td} text-right`}>
                {duration(r.slowestPayment)}
              </td>
              <td className={`${td} text-right`}>{duration(r.average)}</td>
              <td className={`${td} text-right`}>
                <WithinBar value={r.withinTarget} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};

// each branch's target, in minutes
const Targets = ({ targets, onSaved }) => {
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const changed = targets.filter(
    (t) =>
      edits[t.branch._id] !== undefined &&
      Number(edits[t.branch._id]) !== t.minutes
  );
  const invalid = changed.some((t) => {
    const n = Number(edits[t.branch._id]);
    return !Number.isFinite(n) || n < 0.5 || n > 60;
  });

  const save = async () => {
    setSaving(true);
    setMessage(null);
    const response = await saveSpeedTargetsService(
      changed.map((t) => ({
        branch: t.branch._id,
        minutes: Number(edits[t.branch._id]),
      }))
    );
    setSaving(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    setEdits({});
    setMessage({ error: false, text: response.message || 'Targets saved.' });
    onSaved();
  };

  return (
    <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
      <div>
        <h3 className="font-semibold">Target time per branch</h3>
        <p className="text-xs text-text-gray">
          A sale is within target when the customer was served in this time or
          less. Between 0.5 and 60 minutes.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        {targets.map((t) => (
          <label
            key={t.branch._id}
            className="flex items-center gap-2 rounded-lg border border-gray-border px-3 py-2 text-sm"
          >
            <span className="font-medium">{t.branch.name}</span>
            <input
              type="number"
              min={0.5}
              max={60}
              step={0.5}
              value={edits[t.branch._id] ?? t.minutes}
              onChange={(e) =>
                setEdits((prev) => ({
                  ...prev,
                  [t.branch._id]: e.target.value,
                }))
              }
              className="w-20 rounded-md border border-gray-border px-2 py-1 text-right"
              aria-label={`Target minutes for ${t.branch.name}`}
            />
            <span className="text-text-gray">min</span>
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!changed.length || invalid || saving}
          onClick={save}
          className="rounded-lg bg-brand-green px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save targets'}
        </button>
        {invalid && (
          <span className="text-xs" style={{ color: BAD }}>
            A target must be between 0.5 and 60 minutes.
          </span>
        )}
        {message && (
          <span
            className="text-xs"
            style={{ color: message.error ? BAD : GOOD }}
          >
            {message.text}
          </span>
        )}
      </div>
    </section>
  );
};

const SpeedOfService = ({ filters, onLoaded }) => {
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
    fetchSpeedOfServiceService(JSON.parse(requestKey)).then((response) => {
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
  // one target line on the chart when every branch shown has the same target
  const sameTarget = useMemo(() => {
    const minutes = [...new Set((data?.targets || []).map((t) => t.minutes))];
    return minutes.length === 1 ? minutes[0] : null;
  }, [data]);
  const sellerName = data?.sellers?.find((s) => s._id === data.seller)?.name;

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    let insight = t.sales
      ? `${periodName}${sellerName ? `, ${sellerName}` : ''}: customers were served in ${duration(t.average)} on average (median ${duration(t.median)}); ${pct(t.withinTarget)} of ${formatCount(t.sales)} sales were within target.`
      : `${periodName}: no sales could be timed.`;
    if (data.change?.average) {
      insight += ` ${Math.abs(data.change.average)}% ${data.change.average > 0 ? 'slower' : 'faster'} than the period before.`;
    }
    const slowHour = [...data.byHour]
      .filter((h) => h.sales >= 5)
      .sort((a, b) => b.average - a.average)[0];
    if (slowHour && data.byHour.length > 1) {
      insight += ` Slowest hour: ${hourLabel(slowHour.hour)} (${duration(slowHour.average)} on average).`;
    }
    const methods = data.byPaymentType.filter(
      (m) => m.sales >= 5 && m.method !== 'none' && m.method !== 'mixed'
    );
    if (methods.length > 1) {
      const sorted = [...methods].sort(
        (a, b) => a.averagePayment - b.averagePayment
      );
      const quick = sorted[0];
      const slow = sorted[sorted.length - 1];
      if (slow.averagePayment > quick.averagePayment) {
        insight += ` Paying by ${slow.label} took ${duration(slow.averagePayment)} on average, against ${duration(quick.averagePayment)} by ${quick.label}.`;
      }
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Speed of service',
        fileName: `speed-of-service_${from}_${to}`,
        metadata: {
          Report: 'Speed of service',
          Period: periodName,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          ...(sellerName ? { Staff: sellerName } : {}),
          Targets: data.targets
            .map((x) => `${x.branch.name}: ${minutesText(x.minutes)}`)
            .join(', '),
          'Service time':
            'first item added to paid, less time parked; collected scheduled orders from when they were brought back',
          'Timed sales': `${formatCount(t.sales)} of ${formatCount(data.salesInPeriod)}`,
          Generated: new Date().toLocaleString(),
        },
        data: data.bySeller.map((s) => ({
          Staff: s.name,
          Sales: s.sales,
          'Average (s)': s.average,
          'Median (s)': s.median,
          'Order (s)': s.averageOrder ?? '',
          'Payment (s)': s.averagePayment ?? '',
          'Within target (%)': s.withinTarget ?? '',
          Parked: s.parked,
          'Slowest (s)': s.slowest,
        })),
        totals: {
          Staff: 'Total',
          Sales: t.sales,
          'Average (s)': t.average,
          'Median (s)': t.median,
          'Order (s)': t.averageOrder ?? '',
          'Payment (s)': t.averagePayment ?? '',
          'Within target (%)': t.withinTarget ?? '',
          Parked: t.parked,
          'Slowest (s)': t.slowest,
        },
      },
    });
  }, [data, periodName, sellerName, branchIds, from, to, onLoaded]);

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
  const nm = data.notMeasured;
  const skipped = nm ? nm.missing + nm.tooShort + nm.tooLong : 0;
  const segment = (on) =>
    `px-3 py-1.5 rounded-md text-sm ${on ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`;
  const rows = data[tab] || [];
  const chart = data.byHour.map((h) => ({ ...h, label: hourLabel(h.hour) }));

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
            {data.sellers.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-text-gray">
          Service time: first item added to paid, less any time the order was
          parked.
        </p>
      </div>

      {t.sales === 0 ? (
        <p className="text-sm text-text-gray py-10 text-center">
          No sales could be timed in this period.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
            <Kpi
              label="Average service time"
              value={duration(t.average)}
              note={
                data.change?.average ? (
                  <Change
                    value={data.change.average}
                    suffix="vs the period before"
                  />
                ) : data.previous ? (
                  'Same as the period before'
                ) : (
                  'Nothing timed in the period before'
                )
              }
            />
            <Kpi
              label="Median"
              value={duration(t.median)}
              note={`Order ${duration(t.averageOrder)} · payment ${duration(t.averagePayment)} on average`}
            />
            <Kpi
              label="Within target"
              value={pct(t.withinTarget)}
              note={
                data.change?.withinTarget ? (
                  <Change
                    value={data.change.withinTarget}
                    suffix="vs the period before"
                    slowerIsUp={false}
                    points
                  />
                ) : sameTarget ? (
                  `Target ${minutesText(sameTarget)}`
                ) : (
                  'Each branch against its own target'
                )
              }
            />
            <Kpi
              label="Sales timed"
              value={formatCount(t.sales)}
              note={`${formatCount(t.parked)} parked at some point · slowest ${duration(t.slowest)}`}
            />
          </section>

          {skipped > 0 && (
            <p className="mx-3 sm:mx-5 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black">
              {formatCount(skipped)} of {formatCount(data.salesInPeriod)} sales
              were not timed:
              {nm.missing > 0 &&
                ` ${formatCount(nm.missing)} without the till's times (older or offline sales)`}
              {nm.tooShort > 0 &&
                `${nm.missing ? ',' : ''} ${formatCount(nm.tooShort)} under 2 seconds`}
              {nm.tooLong > 0 &&
                `${nm.missing || nm.tooShort ? ',' : ''} ${formatCount(nm.tooLong)} over 2 hours (a till left open)`}
              .
            </p>
          )}

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
            <div>
              <h3 className="font-semibold">Average service time by hour</h3>
              <p className="text-xs text-text-gray">
                When the sale was paid ({data.timezone} time).
                {sameTarget ? ' The dashed line is the target.' : ''}
              </p>
            </div>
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
                    tickFormatter={(v) => duration(v)}
                    width={64}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                    content={({ active, payload }) => {
                      const h = active && payload?.[0]?.payload;
                      if (!h) return null;
                      return (
                        <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md">
                          <p className="font-semibold">
                            {h.label} - {hourLabel(h.hour + 1)}
                          </p>
                          <p>Average: {duration(h.average)}</p>
                          <p>Median: {duration(h.median)}</p>
                          <p>Within target: {pct(h.withinTarget)}</p>
                          <p className="text-text-gray">
                            {formatCount(h.sales)} sale(s)
                          </p>
                        </div>
                      );
                    }}
                  />
                  {sameTarget && (
                    <ReferenceLine
                      y={sameTarget * 60}
                      stroke="#6B7280"
                      strokeDasharray="4 4"
                    />
                  )}
                  <Bar
                    dataKey="average"
                    name="Average service time"
                    fill={BAR}
                    maxBarSize={36}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {data.byPaymentType.length > 0 && (
            <PaymentTypes rows={data.byPaymentType} />
          )}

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
                  <th className={`${th} text-right`}>Sales</th>
                  <th className={`${th} text-right`}>Average</th>
                  <th className={`${th} text-right`}>Median</th>
                  <th className={`${th} text-right`}>Order</th>
                  <th className={`${th} text-right`}>Payment</th>
                  <th className={`${th} text-right`}>Within target</th>
                  <th className={`${th} text-right`}>Slowest</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r._id || r.key || r.day || r.name}
                    className="border-t border-gray-border"
                  >
                    <td className="px-3 py-2">
                      <p className="font-medium">{r.name || r.label}</p>
                      {r.staffId && (
                        <p className="text-xs text-text-gray">{r.staffId}</p>
                      )}
                    </td>
                    <td className={`${td} text-right`}>
                      {formatCount(r.sales)}
                    </td>
                    <td className={`${td} text-right font-medium`}>
                      {duration(r.average)}
                    </td>
                    <td className={`${td} text-right`}>{duration(r.median)}</td>
                    <td className={`${td} text-right`}>
                      {duration(r.averageOrder)}
                    </td>
                    <td className={`${td} text-right`}>
                      {duration(r.averagePayment)}
                    </td>
                    <td className={`${td} text-right`}>
                      <WithinBar value={r.withinTarget} />
                    </td>
                    <td className={`${td} text-right`}>
                      {duration(r.slowest)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-3 py-2 text-xs text-text-gray">
              Order: first item to checkout. Payment: checkout to paid. Not
              shown for scheduled orders collected later.
            </p>
          </section>

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
            <h3 className="font-semibold px-3 sm:px-4 pt-3">
              Slowest {data.slowest.length} sales
            </h3>
            <table className="w-full text-sm mt-2">
              <thead className="bg-gray-shadow10 text-left">
                <tr>
                  <th className={th}>When</th>
                  <th className={th}>Branch</th>
                  <th className={th}>Staff</th>
                  <th className={`${th} text-right`}>Products</th>
                  <th className={`${th} text-right`}>Value</th>
                  <th className={`${th} text-right`}>Service time</th>
                  <th className={`${th} text-right`}>Order · payment</th>
                  <th className={`${th} text-right`}>Parked</th>
                </tr>
              </thead>
              <tbody>
                {data.slowest.map((s) => (
                  <tr key={s._id} className="border-t border-gray-border">
                    <td className={td}>
                      {new Date(s.at).toLocaleString()}
                      {s.scheduled && (
                        <span className="block text-xs text-text-gray">
                          Scheduled order, collected
                        </span>
                      )}
                    </td>
                    <td className={td}>{s.branch.name}</td>
                    <td className={td}>
                      {s.seller}
                      {s.methodLabel && (
                        <span className="block text-xs text-text-gray">
                          Paid by {s.methodLabel}
                        </span>
                      )}
                    </td>
                    <td className={`${td} text-right`}>{s.lines}</td>
                    <td className={`${td} text-right`}>{money(s.value)}</td>
                    <td className={`${td} text-right font-medium`}>
                      <span
                        style={{ color: s.within ? GOOD : BAD }}
                        aria-hidden
                      >
                        {s.within ? '✓' : '✕'}{' '}
                      </span>
                      {duration(s.total)}
                      <span className="sr-only">
                        {s.within ? ' within target' : ' over target'}
                      </span>
                    </td>
                    <td className={`${td} text-right`}>
                      {s.order === null
                        ? '-'
                        : `${duration(s.order)} · ${duration(s.payment)}`}
                    </td>
                    <td className={`${td} text-right`}>
                      {s.parked ? duration(s.parked) : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      {data.targets.length > 0 && (
        <Targets
          targets={data.targets}
          onSaved={() => setAttempt((n) => n + 1)}
        />
      )}
    </div>
  );
};

export default SpeedOfService;
