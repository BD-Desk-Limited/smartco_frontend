'use client';
import React from 'react';
import {
  FaCheckCircle,
  FaClock,
  FaExclamationTriangle,
  FaSyncAlt,
} from 'react-icons/fa';

/*
  Production station > Plan (Pro: 'production_planning'): the production plan a manager published
  (Reports > Operations > Product projection) for today and tomorrow at the work branch.
  Today: each thing to make, its batches and when each must be ready, and how far along it is:
  made (approved), waiting for a manager's approval, left. Then what is short and the products the
  plan is for. Tomorrow: a preview.
  The seen-version marker (the "new" dot on the tab) lives in ProductionStation.
*/
const BAD = '#DC2626';
const qty = (v, unit) =>
  `${Number(v || 0).toLocaleString('en', { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`;
const twelve = (h) => {
  const n = h % 12 === 0 ? 12 : h % 12;
  return `${n}${h < 12 ? 'am' : 'pm'}`;
};
const readyText = (h) =>
  h === null || h === undefined ? 'before opening' : `by ${twelve(h)}`;
const stamp = (at) =>
  at
    ? new Date(at).toLocaleString('en', {
        weekday: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

const Card = ({ children }) => (
  <section className="rounded-xl bg-white text-text-black p-4 shadow flex flex-col gap-3">
    {children}
  </section>
);

const Published = ({ plan }) => (
  <p className="text-xs text-text-gray">
    Version {plan.version}, published {stamp(plan.publishedAt)}
    {plan.publishedBy ? ` by ${plan.publishedBy}` : ''}
  </p>
);

const MakeLine = ({ m, progress }) => {
  const done = m.made + m.waiting;
  const share = (v) =>
    m.quantity > 0 ? `${Math.min(100, (v / m.quantity) * 100)}%` : '0%';
  return (
    <li className="rounded-lg border border-gray-border p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold">{m.name}</span>
        <span className="text-sm">
          {progress && done >= m.quantity ? (
            <span className="text-brand-green inline-flex items-center gap-1">
              <FaCheckCircle aria-hidden /> Done
            </span>
          ) : progress ? (
            <>
              <strong>{qty(m.left, m.unit)}</strong> left of{' '}
              {qty(m.quantity, m.unit)}
            </>
          ) : (
            <strong>{qty(m.quantity, m.unit)}</strong>
          )}
        </span>
      </div>
      {progress && (
        <>
          <div
            className="h-2 rounded-full bg-gray-shadow10 overflow-hidden flex"
            role="img"
            aria-label={`${qty(m.made, m.unit)} made, ${qty(m.waiting, m.unit)} waiting for approval, ${qty(m.left, m.unit)} left`}
          >
            <div className="bg-brand-green" style={{ width: share(m.made) }} />
            <div
              className="bg-amber-400 ml-0.5"
              style={{ width: share(m.waiting) }}
            />
          </div>
          <p className="text-xs text-text-gray">
            {qty(m.made, m.unit)} made
            {m.waiting > 0 &&
              ` · ${qty(m.waiting, m.unit)} waiting for approval`}
          </p>
        </>
      )}
      <div className="flex flex-wrap gap-1">
        {m.batches.map((b, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1 rounded-full bg-gray-shadow10 px-2 py-0.5 text-xs"
          >
            <FaClock aria-hidden /> {qty(b.quantity, m.unit)}{' '}
            {readyText(b.readyBy)}
          </span>
        ))}
      </div>
    </li>
  );
};

const DayPlan = ({ plan, progress }) => (
  <>
    {plan.short.length > 0 && (
      <div
        className="rounded-lg border p-3 text-sm flex flex-col gap-1"
        style={{ borderColor: BAD }}
      >
        <p className="font-semibold" style={{ color: BAD }}>
          <FaExclamationTriangle className="inline" aria-hidden /> Not enough
          stock - tell a manager
        </p>
        <ul className="text-sm">
          {plan.short.map((r) => (
            <li key={r.material}>
              {r.name}: short {qty(r.short, r.unit)} (needs{' '}
              {qty(r.needed, r.unit)}, {qty(r.inStock, r.unit)} in stock)
            </li>
          ))}
        </ul>
      </div>
    )}
    {plan.make.length === 0 ? (
      <p className="text-sm text-text-gray">
        Nothing to make: the stock covers the plan.
      </p>
    ) : (
      <ul className="flex flex-col gap-2">
        {plan.make.map((m) => (
          <MakeLine key={m.material} m={m} progress={progress} />
        ))}
      </ul>
    )}
    {plan.products.length > 0 && (
      <details className="text-sm">
        <summary className="cursor-pointer text-text-gray">
          The {plan.products.length} product(s) this plan is for
        </summary>
        <ul className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6">
          {plan.products.map((p) => (
            <li key={p.name} className="flex justify-between gap-2 py-0.5">
              <span>{p.name}</span>
              <span>
                {p.units}
                {p.booked > 0 && (
                  <span className="text-text-gray"> ({p.booked} booked)</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </details>
    )}
  </>
);

const ProductionPlan = ({ plans, error, loading, onRefresh, fresh }) => (
  <div className="max-w-3xl mx-auto flex flex-col gap-3">
    <div className="flex items-start justify-between gap-2">
      <div>
        <h1 className="text-lg font-semibold">Production plan</h1>
        <p className="text-sm opacity-70">
          What to make and when it should be ready, as a manager planned it.
          Record what you make in Production.
        </p>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={loading}
        className="h-9 px-3 rounded-md border border-gray-border flex items-center gap-2 text-sm disabled:opacity-50"
      >
        <FaSyncAlt className={loading ? 'animate-spin' : ''} /> Refresh
      </button>
    </div>

    {error && (
      <p className="text-sm" style={{ color: BAD }}>
        {error}
      </p>
    )}

    {plans && (
      <>
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">Today</h2>
            {plans.today && fresh.today && (
              <span className="rounded-full bg-brand-green text-white text-[10px] px-2">
                {plans.today.version > 1 ? 'Updated' : 'New'}
              </span>
            )}
          </div>
          {plans.today ? (
            <>
              <Published plan={plans.today} />
              <DayPlan plan={plans.today} progress />
            </>
          ) : (
            <p className="text-sm text-text-gray">
              No plan has been published for today.
            </p>
          )}
        </Card>
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">Tomorrow</h2>
            {plans.tomorrow && fresh.tomorrow && (
              <span className="rounded-full bg-brand-green text-white text-[10px] px-2">
                {plans.tomorrow.version > 1 ? 'Updated' : 'New'}
              </span>
            )}
          </div>
          {plans.tomorrow ? (
            <>
              <Published plan={plans.tomorrow} />
              <DayPlan plan={plans.tomorrow} progress={false} />
            </>
          ) : (
            <p className="text-sm text-text-gray">Not published yet.</p>
          )}
        </Card>
        <p className="text-xs opacity-70">Times in {plans.timezone} time.</p>
      </>
    )}
  </div>
);

export default ProductionPlan;
