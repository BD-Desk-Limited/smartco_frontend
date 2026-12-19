'use client';
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { FaChartLine } from 'react-icons/fa';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchProfitSnapshotService } from '@/services/reportServices';
import { usePlan } from '@/utilities/planFeatures';
import { formatMoney } from '../../reports/reportFormat';

/*
  Dashboard: sales and gross profit so far today / this week / this month / this year, against the
  same stretch of an earlier period up to the same moment (controllers/profitSnapshotController.js).
  Admins with Reports access see every branch; managers their own. Comparing needs Pro
  (report_compare); without it the figures show alone.
*/
const ADMIN_REPORT = '/pages/account/admin/reports/profit';
const NOW = '#2563EB';
const BEFORE = '#6B7280';
const UP = '#16A34A';
const DOWN = '#DC2626';
const PERIODS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This week' },
  { key: 'month', label: 'This month' },
  { key: 'year', label: 'This year' },
];
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const DAYS = 'Mon Tue Wed Thu Fri Sat Sun'.split(' ');
const STORE = 'dashboard.salesProfit';

const pct = (v) =>
  `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;

// what the period is set against, in words
const againstName = (period, against) => {
  if (against === 'lastYear' || period === 'year') return 'last year';
  if (period === 'today') {
    const day = new Date().toLocaleDateString('en-GB', { weekday: 'long' });
    return `last ${day}`;
  }
  return period === 'week' ? 'last week' : 'last month';
};

// a change with its direction, never color alone; points for the margin
const Change = ({ value, points = false }) => {
  if (value === null || value === undefined) return null;
  const flat = Math.abs(value) < 0.05;
  const up = value > 0;
  return (
    <span className="text-xs whitespace-nowrap">
      {!flat && (
        <span style={{ color: up ? UP : DOWN }} aria-hidden>
          {up ? '▲' : '▼'}{' '}
        </span>
      )}
      {flat
        ? 'no change'
        : `${up ? '+' : ''}${points ? `${Number(value).toFixed(1)} pts` : pct(value)}`}
    </span>
  );
};

const Figure = ({ label, value, change, points, was }) => (
  <div className="flex flex-col gap-0.5 min-w-0">
    <span className="text-xs text-text-gray">{label}</span>
    <span className="text-lg md:text-xl font-bold truncate">{value}</span>
    <span className="flex flex-wrap items-center gap-x-1 text-text-gray">
      <Change value={change} points={points} />
      {was && <span className="text-xs truncate">from {was}</span>}
    </span>
  </div>
);

const readSaved = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
    return {
      period: PERIODS.some((p) => p.key === saved.period)
        ? saved.period
        : 'today',
      against: saved.against === 'lastYear' ? 'lastYear' : 'previous',
    };
  } catch {
    return { period: 'today', against: 'previous' };
  }
};

// reportLink: the Profit reports of this side (admin or manager)
const SalesProfitCard = ({ reportLink = ADMIN_REPORT }) => {
  const plan = usePlan();
  const [choice, setChoice] = useState(readSaved);
  const [metric, setMetric] = useState('sales');
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const { period, against } = choice;
  const key = `${period}|${against}`;
  const loading = result.key !== key;
  const data = result.data;

  useEffect(() => {
    let live = true;
    fetchProfitSnapshotService({ period, against }).then((response) => {
      if (!live) return;
      setResult((r) => ({
        key: `${period}|${against}`,
        data: response.data || r.data,
        error: response.error || null,
      }));
    });
    return () => {
      live = false;
    };
  }, [period, against]);

  const choose = (next) => {
    const value = { ...choice, ...next };
    setChoice(value);
    try {
      localStorage.setItem(STORE, JSON.stringify(value));
    } catch {
      // private browsing: the choice just isn't kept
    }
  };

  const money = (v, opts) => formatMoney(v, data?.currency, opts);

  // running totals, so a period not yet over reads fairly against the same stretch before
  const chart = useMemo(() => {
    if (!data?.unit) return [];
    const now = data.now.series || [];
    const before = data.before?.series || [];
    const length = Math.max(now.length, before.length);
    let a = 0;
    let b = 0;
    return Array.from({ length }, (_, i) => {
      if (i < now.length) a += now[i][metric];
      if (i < before.length) b += before[i][metric];
      return {
        label:
          data.unit === 'month'
            ? MONTHS[i]
            : data.period === 'week'
              ? DAYS[i]
              : String(i + 1),
        now: i < now.length ? a : null,
        before: data.before && i < before.length ? b : null,
      };
    });
  }, [data, metric]);

  if (!data && result.error) return null;

  const n = data?.now;
  const b = data?.before;
  const c = data?.change;
  const name = againstName(period, against);
  const chip = (on) =>
    `px-2.5 py-1 rounded-md text-xs md:text-sm ${on ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`;

  return (
    <section
      aria-label="Sales and profit"
      className="mx-3 md:mx-6 mt-4 rounded-xl bg-white border border-gray-border shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-gray-border">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <FaChartLine className="text-brand-blue" />
          Sales and profit
        </h2>
        <div className="flex flex-wrap items-center gap-1">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={period === p.key}
              onClick={() => choose({ period: p.key })}
              className={chip(period === p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {!data ? (
        <div className="px-4 py-8 text-center text-sm text-text-gray">
          Loading…
        </div>
      ) : (
        <div
          className={`px-4 py-3 flex flex-col gap-3 transition-opacity ${loading ? 'opacity-60' : ''}`}
        >
          {!data.compareLocked && period !== 'year' && (
            <div className="flex flex-wrap items-center gap-1 text-xs text-text-gray">
              <span>Against</span>
              <button
                type="button"
                aria-pressed={against === 'previous'}
                onClick={() => choose({ against: 'previous' })}
                className={chip(against === 'previous')}
              >
                {againstName(period, 'previous')}
              </button>
              <button
                type="button"
                aria-pressed={against === 'lastYear'}
                onClick={() => choose({ against: 'lastYear' })}
                className={chip(against === 'lastYear')}
              >
                last year
              </button>
              <span>, up to the same time</span>
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Figure
              label="Sales"
              value={money(n.sales)}
              change={c?.sales}
              was={b ? money(b.sales) : null}
            />
            <Figure
              label="Gross profit"
              value={money(n.profit)}
              change={c?.profit}
              was={b ? money(b.profit) : null}
            />
            <Figure
              label="Margin"
              value={n.margin === null ? '-' : pct(n.margin)}
              change={c?.margin}
              points
              was={b && b.margin !== null ? pct(b.margin) : null}
            />
            <Figure
              label={`Orders · ${n.average === null ? '-' : money(n.average)} each`}
              value={n.orders.toLocaleString('en')}
              change={c?.orders}
              was={b ? b.orders.toLocaleString('en') : null}
            />
          </div>

          {chart.length > 1 && (
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1">
                  {['sales', 'profit'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={metric === m}
                      onClick={() => setMetric(m)}
                      className={chip(metric === m)}
                    >
                      {m === 'sales' ? 'Sales' : 'Gross profit'}
                    </button>
                  ))}
                </div>
                <span className="flex items-center gap-3 text-xs text-text-gray">
                  <span>
                    <span style={{ color: NOW }} aria-hidden>
                      ━
                    </span>{' '}
                    So far
                  </span>
                  {b && (
                    <span>
                      <span style={{ color: BEFORE }} aria-hidden>
                        ┅
                      </span>{' '}
                      {name}
                    </span>
                  )}
                </span>
              </div>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chart}
                    margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 10 }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={{ fontSize: 10 }}
                      tickFormatter={(v) => money(v, { compact: true })}
                      width={56}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        const p = active && payload?.[0]?.payload;
                        if (!p) return null;
                        return (
                          <div className="rounded-lg border border-gray-border bg-white px-3 py-2 text-xs shadow-md">
                            <p className="font-semibold">
                              {metric === 'sales' ? 'Sales' : 'Gross profit'} to{' '}
                              {data.unit === 'month' ? 'end of ' : ''}
                              {label}
                            </p>
                            {p.now !== null && <p>So far: {money(p.now)}</p>}
                            {p.before !== null && (
                              <p className="text-text-gray">
                                {name}: {money(p.before)}
                              </p>
                            )}
                          </div>
                        );
                      }}
                    />
                    {b && (
                      <Line
                        dataKey="before"
                        stroke={BEFORE}
                        strokeWidth={2}
                        strokeDasharray="5 4"
                        dot={false}
                        isAnimationActive={false}
                      />
                    )}
                    <Line
                      dataKey="now"
                      stroke={NOW}
                      strokeWidth={2}
                      dot={false}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-gray border-t border-gray-border pt-2">
            <span>
              {n.otherCosts > 0
                ? `${money(n.otherCosts)} lost to waste, shrinkage and production`
                : n.otherCosts < 0
                  ? `${money(-n.otherCosts)} of stock turned up in counts`
                  : 'Net sales, after cash discounts'}
              {data.compareLocked &&
                ` · Compare with earlier periods on ${plan.needs('report_compare') || 'Pro'}`}
            </span>
            <Link href={reportLink} className="text-brand-blue hover:underline">
              Gross Profit report
            </Link>
          </div>
        </div>
      )}
    </section>
  );
};

export default SalesProfitCard;
