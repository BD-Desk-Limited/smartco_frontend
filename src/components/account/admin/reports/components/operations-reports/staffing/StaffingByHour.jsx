'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchStaffingService } from '@/services/reportServices';
import { formatCount, rangeLabel } from '../../../reportFormat';
import {
  hourName,
  hourTick,
} from '../../sales-reports/sales-by-hour/hourFormat';
import { duration } from '../speed-of-service/SpeedOfService';

/*
  Operations Reports > "Staffing by hour" (Plus: 'operational_reports'): were there enough people on
  the tills? For each hour of an average day (and each weekday-hour): orders, cashiers selling,
  orders per cashier, service time against target, parks and voids per 100 orders, and the
  cashiers the hour needed at the branch's own speed. Short: half a cashier or more below what was
  needed. (controllers/operationalReportController.js staffingReport)
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap text-right';
const BAD = '#DC2626';
const DAYS = [
  { key: 'all', label: 'Every day' },
  { key: 'weekdays', label: 'Mon - Fri' },
  { key: 'weekends', label: 'Sat - Sun' },
];
// Monday first (Mongo's day numbers: 1 = Sunday)
const ROWS = [
  { dow: 2, label: 'Mon' },
  { dow: 3, label: 'Tue' },
  { dow: 4, label: 'Wed' },
  { dow: 5, label: 'Thu' },
  { dow: 6, label: 'Fri' },
  { dow: 7, label: 'Sat' },
  { dow: 1, label: 'Sun' },
];
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const one = (v) =>
  v === null || v === undefined
    ? '-'
    : Number(v).toLocaleString('en', { maximumFractionDigits: 1 });
// brand green, pale to full, by orders per cashier (0 - 1)
const shade = (t) =>
  t <= 0 ? '#F4F6F8' : `rgba(115, 148, 0, ${0.12 + 0.88 * Math.min(t, 1)})`;

const Kpi = ({ label, value, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const Short = () => (
  <span className="inline-flex items-center gap-1" style={{ color: BAD }}>
    <FaExclamationTriangle aria-hidden />
    Short
  </span>
);

const StaffingByHour = ({ filters, onLoaded }) => {
  const { from, to, branchIds, exclude } = filters;
  const shifts = exclude?.shifts;
  const [days, setDays] = useState('all');
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    exclude: shifts?.length ? { shifts } : null,
    days,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchStaffingService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      // a refused period keeps nothing of the last one on screen
      setData(response.data || null);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const periodName = rangeLabel(from, to);
  const daysName = DAYS.find((d) => d.key === days).label.toLowerCase();

  const grid = useMemo(() => {
    const cells = new Map(
      (data?.cells || []).map((c) => [`${c.dow}-${c.hour}`, c])
    );
    const busy = (data?.cells || []).map((c) => c.hour);
    const first = busy.length ? Math.min(...busy) : 8;
    const last = busy.length ? Math.max(...busy) : 20;
    const top = Math.max(
      ...(data?.cells || []).map((c) => c.ordersPerCashier || 0),
      1
    );
    return {
      cells,
      top,
      hours: Array.from({ length: last - first + 1 }, (_, i) => first + i),
    };
  }, [data]);

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    let insight = t.orders
      ? `${periodName}, ${daysName}: ${one(t.ordersPerDay)} orders a day${t.busiestHour ? `, busiest ${hourName(t.busiestHour.hour)} (${one(t.busiestHour.ordersPerDay)} orders on an average day)` : ''}.`
      : `${periodName}: no sales.`;
    if (data.shortest.length) {
      const s = data.shortest[0];
      insight += ` Most short: ${s.label} ${hourName(s.hour)}, ${one(s.cashiers)} cashier(s) selling where about ${s.suggested} were needed (${pct(s.withinTarget)} served within target).`;
    } else if (t.orders) {
      insight += ' No hour was short of cashiers.';
    }
    const row = (label, h) => ({
      Hour: label,
      'Orders a day': h.ordersPerDay,
      'Cashiers selling': h.cashiers,
      'Orders per cashier': h.ordersPerCashier ?? '',
      'Average service (s)': h.averageService ?? '',
      'Within target (%)': h.withinTarget ?? '',
      'Parks per 100': h.parksPer100 ?? '',
      'Voids per 100': h.voidsPer100 ?? '',
      'Cashiers needed': h.needed,
      Short: h.short ? 'Yes' : '',
    });
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Staffing by hour',
        fileName: `staffing-by-hour_${from}_${to}`,
        metadata: {
          Report: 'Staffing by hour',
          Period: periodName,
          Days: DAYS.find((d) => d.key === days).label,
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          'Average day': `over the ${data.dayCount} day(s) of the period`,
          'Cashiers selling': 'people who made at least one sale in the hour',
          'Cashiers needed': `orders x the branch's service time, over ${data.busyShare}% of an hour per cashier`,
          Generated: new Date().toLocaleString(),
        },
        data: data.hours.map((h) => row(hourName(h.hour), h)),
      },
    });
  }, [data, periodName, daysName, days, branchIds, from, to, onLoaded]);

  const daySwitch = (
    <div className="flex flex-wrap items-center gap-3 px-3 sm:px-5">
      <div
        className="flex gap-1 rounded-lg border border-gray-border p-1"
        role="group"
        aria-label="Days"
      >
        {DAYS.map((d) => (
          <button
            key={d.key}
            type="button"
            aria-pressed={days === d.key}
            onClick={() => setDays(d.key)}
            className={`px-3 py-1 rounded-md text-sm ${days === d.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-text-gray">
        An average day of the period. Cashiers selling: people who made at least
        one sale in that hour.
      </p>
    </div>
  );

  if (error && !data) {
    return (
      <div className="flex flex-col gap-4 bg-white py-5">
        {daySwitch}
        <div className="flex flex-col items-center gap-3 py-6">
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
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {daySwitch}

      {t.orders === 0 ? (
        <p className="text-sm text-text-gray py-10 text-center">
          No sales in this period.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
            <Kpi
              label="Orders a day"
              value={one(t.ordersPerDay)}
              note={`${formatCount(t.orders)} over ${data.dayCount} day(s)`}
            />
            <Kpi
              label="Busiest hour"
              value={t.busiestHour ? hourName(t.busiestHour.hour) : '-'}
              note={
                t.busiestHour
                  ? `${one(t.busiestHour.ordersPerDay)} orders on an average day`
                  : ''
              }
            />
            <Kpi
              label="Service"
              value={duration(t.averageService)}
              note={`${pct(t.withinTarget)} within target`}
            />
            <Kpi
              label="Short-staffed"
              value={
                <span style={{ color: t.shortCells ? BAD : undefined }}>
                  {formatCount(t.shortCells)} weekday-hour(s)
                </span>
              }
              note={`${formatCount(t.shortHours)} hour(s) short on an average day`}
            />
          </section>

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
            <div className="px-3 sm:px-4 pt-3">
              <h3 className="font-semibold">Hour by hour</h3>
              <p className="text-xs text-text-gray">
                Cashiers needed: the hour&apos;s orders at the branch&apos;s own
                service time, with each cashier busy {data.busyShare}% of the
                hour (queues build long before 100%). A rule of thumb.
              </p>
            </div>
            <table className="w-full text-sm mt-2">
              <thead className="bg-gray-shadow10">
                <tr>
                  <th className={`${th} text-left`}>Hour</th>
                  <th className={`${th} text-right`}>Orders a day</th>
                  <th className={`${th} text-right`}>Cashiers selling</th>
                  <th className={`${th} text-right`}>Orders per cashier</th>
                  <th className={`${th} text-right`}>Service</th>
                  <th className={`${th} text-right`}>Within target</th>
                  <th className={`${th} text-right`}>Parks / voids per 100</th>
                  <th className={`${th} text-right`}>Cashiers needed</th>
                </tr>
              </thead>
              <tbody>
                {data.hours.map((h) => (
                  <tr key={h.hour} className="border-t border-gray-border">
                    <td className="px-3 py-2 whitespace-nowrap font-medium">
                      {hourName(h.hour)}
                    </td>
                    <td className={td}>{one(h.ordersPerDay)}</td>
                    <td className={td}>{one(h.cashiers)}</td>
                    <td className={td}>{one(h.ordersPerCashier)}</td>
                    <td className={td}>{duration(h.averageService)}</td>
                    <td className={td}>{pct(h.withinTarget)}</td>
                    <td className={td}>
                      {one(h.parksPer100)} / {one(h.voidsPer100)}
                    </td>
                    <td className={`${td} font-medium`}>
                      {h.suggested || '-'}
                      <span className="block text-xs font-normal text-text-gray">
                        {h.short ? <Short /> : `${one(h.needed)} needed`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3 overflow-x-auto">
            <div>
              <h3 className="font-semibold">Orders per cashier</h3>
              <p className="text-xs text-text-gray">
                Darker: each cashier had more orders.{' '}
                <span style={{ color: BAD }}>
                  <FaExclamationTriangle className="inline" aria-hidden /> short
                </span>
                : fewer cashiers than the hour needed, on an average day of that
                weekday.
              </p>
            </div>
            <table className="text-xs border-separate border-spacing-0.5">
              <thead>
                <tr>
                  <th />
                  {grid.hours.map((h) => (
                    <th key={h} className="font-normal text-text-gray px-1">
                      {hourTick(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((d) => (
                  <tr key={d.dow}>
                    <th className="font-normal text-text-gray pr-2 text-left whitespace-nowrap">
                      {d.label}{' '}
                      <span className="opacity-60">
                        ×{data.weekdays[d.dow] || 0}
                      </span>
                    </th>
                    {grid.hours.map((h) => {
                      const c = grid.cells.get(`${d.dow}-${h}`);
                      const value = c?.ordersPerCashier || 0;
                      return (
                        <td
                          key={h}
                          title={
                            c
                              ? `${d.label} ${hourName(h)}: ${one(c.ordersPerDay)} orders, ${one(c.cashiers)} cashier(s), ${one(c.ordersPerCashier)} each; ${c.suggested} needed${c.short ? ' (short)' : ''}`
                              : `${d.label} ${hourName(h)}: no sales`
                          }
                          className="h-8 min-w-8 rounded text-center align-middle"
                          style={{
                            background: shade(value / grid.top),
                            color: value / grid.top > 0.6 ? '#fff' : undefined,
                            outline: c?.short ? `2px solid ${BAD}` : undefined,
                          }}
                        >
                          {c ? (
                            <>
                              {c.short && (
                                <FaExclamationTriangle
                                  className="inline mr-0.5"
                                  style={{ color: BAD }}
                                  aria-label="short"
                                />
                              )}
                              {one(c.ordersPerCashier)}
                            </>
                          ) : (
                            ''
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-text-gray">
              ×N: how many of that weekday the period has. Hours in{' '}
              {data.timezone} time.
            </p>
          </section>

          {data.shortest.length > 0 && (
            <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
              <h3 className="font-semibold px-3 sm:px-4 pt-3">
                Most short-staffed hours
              </h3>
              <table className="w-full text-sm mt-2">
                <thead className="bg-gray-shadow10">
                  <tr>
                    <th className={`${th} text-left`}>When</th>
                    <th className={`${th} text-right`}>Orders</th>
                    <th className={`${th} text-right`}>Cashiers selling</th>
                    <th className={`${th} text-right`}>Needed</th>
                    <th className={`${th} text-right`}>Service</th>
                    <th className={`${th} text-right`}>Within target</th>
                  </tr>
                </thead>
                <tbody>
                  {data.shortest.map((c) => (
                    <tr
                      key={`${c.dow}-${c.hour}`}
                      className="border-t border-gray-border"
                    >
                      <td className="px-3 py-2 whitespace-nowrap font-medium">
                        {c.label}, {hourName(c.hour)}
                      </td>
                      <td className={td}>{one(c.ordersPerDay)}</td>
                      <td className={td}>{one(c.cashiers)}</td>
                      <td className={`${td} font-medium`}>
                        {c.suggested}{' '}
                        <span className="text-xs font-normal text-text-gray">
                          ({one(c.needed)})
                        </span>
                      </td>
                      <td className={td}>{duration(c.averageService)}</td>
                      <td className={td}>{pct(c.withinTarget)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-3 py-2 text-xs text-text-gray">
                On an average day of that weekday in the period.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
};

export default StaffingByHour;
