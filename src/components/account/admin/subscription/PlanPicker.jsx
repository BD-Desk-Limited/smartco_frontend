'use client';
import React, { useState } from 'react';
import { FaCheck, FaTimes } from 'react-icons/fa';
import { startCheckoutService } from '@/services/subscriptionServices';
import {
  formatPlanDate,
  formatPrice,
  CYCLE_LABELS,
  CYCLE_UNITS,
} from './subscriptionFormat';

// what a plan allows, in words (limits from the server: branches, extraBranchCost, users, smsPerMonth)
const limitLines = (limits, currency) =>
  limits
    ? [
        `${limits.branches} branch${limits.branches === 1 ? '' : 'es'} included · ${formatPrice(limits.extraBranchCost, currency)} a month for each extra`,
        limits.users === null
          ? 'Unlimited staff logins'
          : `Up to ${limits.users} staff logins`,
        limits.smsPerMonth
          ? `${limits.smsPerMonth.toLocaleString('en')} SMS a month included`
          : 'No SMS included (buy top-ups)',
      ]
    : [];

const sameDay = (a, b) =>
  new Date(a).toDateString() === new Date(b).toDateString();

/*
  Every plan side by side, with the extras each includes and what it costs. Paying goes to
  Paystack and comes back to this page (?reference=...), where SubscriptionPage checks it.
  highlight: a plan to pick out (from an upgrade hint, ?plan=Pro).
*/
const PlanPicker = ({ data, highlight }) => {
  const { plans, cycles, currency, plan: current, paymentsReady } = data;
  const [cycle, setCycle] = useState(
    data.billing.cycle && cycles.includes(data.billing.cycle)
      ? data.billing.cycle
      : cycles[0]
  );
  const [busy, setBusy] = useState(null);
  // extra branches paid for with the plan, on top of its own (starts at those kept on now)
  const [extra, setExtra] = useState(
    String(data.limits?.extraBranchesNext ?? 0)
  );
  const extraBranches = Number(extra);
  const extraOk =
    Number.isInteger(extraBranches) &&
    extraBranches >= 0 &&
    extraBranches <= 200;
  // one extra branch for this cycle: its monthly price, scaled as the plan's price is
  const extraPrice = (p) =>
    p.prices.monthly
      ? Math.round(
          ((p.limits?.extraBranchCost || 0) * p.prices[cycle]) / p.prices.monthly
        )
      : 0;
  const [error, setError] = useState(null);

  // every extra any plan has, so each card can show what it lacks too
  const extras = [];
  plans.forEach((p) =>
    p.features.forEach((f) => {
      if (!extras.some((e) => e.feature === f.feature)) extras.push(f);
    })
  );
  const rank = (name) => plans.findIndex((p) => p.name === name);
  const currentRank = current.active ? rank(current.name) : -1;

  const pay = async (planName) => {
    setBusy(planName);
    setError(null);
    const response = await startCheckoutService({
      plan: planName,
      cycle,
      extraBranches: extraOk ? extraBranches : 0,
    });
    if (response.error) {
      setBusy(null);
      setError(response.error);
      return;
    }
    // to Paystack; it sends the browser back here when done
    window.location.assign(response.data.authorizationUrl);
  };

  const buttonLabel = (p) => {
    if (!current.active || current.kind !== 'paid') return 'Subscribe';
    if (p.name === current.name) return 'Renew';
    return rank(p.name) > currentRank ? 'Upgrade' : 'Downgrade';
  };

  return (
    <section className="bg-white rounded-xl p-4 md:p-6 flex flex-col gap-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-black">Plans</h2>
          <p className="text-sm text-text-gray">
            Every plan includes the sales point, products, customers and
            reports. Higher plans add the extras below.
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label="Billing cycle"
          className="inline-flex self-start rounded-lg bg-gray-shadow10 p-1"
        >
          {cycles.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={cycle === c}
              onClick={() => setCycle(c)}
              className={`px-3 py-1.5 text-sm rounded-md ${
                cycle === c
                  ? 'bg-white text-brand-green font-semibold shadow-sm'
                  : 'text-text-gray'
              }`}
            >
              {CYCLE_LABELS[c] || c}
            </button>
          ))}
        </div>
      </div>

      <label className="flex flex-wrap items-center gap-2 text-sm text-text-black">
        Extra branches, on top of the plan&apos;s
        <input
          type="number"
          min={0}
          max={200}
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
          className="h-9 w-20 rounded-md border border-gray-border px-2"
        />
        <span className="text-xs text-text-gray">
          Prices below include them.
        </span>
      </label>

      {!paymentsReady && (
        <p className="text-sm bg-amber-50 text-amber-900 rounded-md px-3 py-2">
          Online payment is not available yet. Please contact support to
          subscribe.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {plans.map((p) => {
          const isCurrent = current.active && p.name === current.name;
          const price =
            p.prices[cycle] + (extraOk ? extraBranches * extraPrice(p) : 0);
          const saving =
            cycle === 'yearly' && p.prices.monthly
              ? p.prices.monthly * 12 - p.prices.yearly
              : 0;
          const has = (feature) =>
            p.features.some((f) => f.feature === feature);
          const picked = highlight === p.name;
          const startsLater =
            current.active &&
            current.kind === 'paid' &&
            p.startsAt &&
            !sameDay(p.startsAt, new Date());
          return (
            <article
              key={p.name}
              className={`rounded-xl border p-4 flex flex-col gap-3 ${
                picked
                  ? 'border-brand-green ring-2 ring-green-shadow7'
                  : isCurrent
                    ? 'border-brand-blue'
                    : 'border-gray-shadow10'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-text-black">{p.name}</h3>
                {isCurrent && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                    Current
                  </span>
                )}
              </div>
              <p>
                <span className="text-2xl font-bold text-text-black">
                  {formatPrice(price, currency)}
                </span>
                <span className="text-sm text-text-gray">
                  {' '}
                  / {CYCLE_UNITS[cycle] || cycle}
                </span>
              </p>
              {saving > 0 && (
                <p className="text-xs text-green-800">
                  Save {formatPrice(saving, currency)} a year
                </p>
              )}
              <ul className="flex flex-col gap-0.5 text-xs text-text-black border-y border-gray-shadow10 py-2">
                {limitLines(p.limits, currency).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <ul className="flex flex-col gap-1 text-sm flex-1">
                {extras.length === 0 && (
                  <li className="text-text-gray">Everything SmartCo has.</li>
                )}
                {extras.map((f) => (
                  <li
                    key={f.feature}
                    className={`flex items-start gap-2 ${has(f.feature) ? 'text-text-black' : 'text-text-gray line-through decoration-gray-300'}`}
                    title={f.description}
                  >
                    {has(f.feature) ? (
                      <FaCheck
                        className="mt-1 text-brand-green shrink-0"
                        aria-label="Included"
                      />
                    ) : (
                      <FaTimes
                        className="mt-1 text-gray-400 shrink-0"
                        aria-label="Not included"
                      />
                    )}
                    {f.label}
                  </li>
                ))}
              </ul>
              {startsLater && (
                <p className="text-xs text-text-gray">
                  Starts on {formatPlanDate(p.startsAt)}, after what you have
                  now.
                </p>
              )}
              <button
                type="button"
                disabled={!paymentsReady || Boolean(busy)}
                onClick={() => pay(p.name)}
                className={`w-full py-2 rounded-md text-sm font-semibold disabled:opacity-50 ${
                  isCurrent
                    ? 'border border-brand-blue text-brand-blue hover:bg-blue-50'
                    : 'bg-brand-green text-white hover:bg-green-shadow1'
                }`}
              >
                {busy === p.name
                  ? 'Opening payment…'
                  : `${buttonLabel(p)} · ${formatPrice(price, currency)}`}
              </button>
            </article>
          );
        })}
      </div>
      <p className="text-xs text-text-gray">
        Payments are made securely with Paystack. An upgrade starts at once; a
        downgrade starts when your current plan ends. Your card is saved for
        automatic renewal, which you can cancel at any time.
        {data.smsTopupPrice
          ? ` SMS beyond a plan's monthly allowance cost ${formatPrice(data.smsTopupPrice, currency)} each.`
          : ''}
      </p>
    </section>
  );
};

export default PlanPicker;
