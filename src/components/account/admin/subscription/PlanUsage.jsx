'use client';
import React, { useState } from 'react';
import { FaCommentDots, FaStore, FaUsers } from 'react-icons/fa';
import {
  setExtraBranchesService,
  startAddonCheckoutService,
} from '@/services/subscriptionServices';
import { formatPlanDate, formatPrice } from './subscriptionFormat';

/*
  What the plan allows and what is used (server: utilities/planLimits.js, sent as data.limits):
    branches  the plan's + extra ones paid for. Add more now (paid for the days left of the paid
              time, then kept on at renewals), or set how many to keep from the next payment.
    staff     active staff logins (the super admin is not counted)
    SMS       this month's allowance, then top-up credits (bought in hundreds, they do not expire)
  Paying goes to Paystack and back to this page, like a plan payment.
*/
const SMS_PACKS = [100, 500, 1000, 5000];

const Meter = ({ Icon, title, used, allowed, children }) => {
  const unlimited = allowed === null || allowed === undefined;
  const share = unlimited || !allowed ? 0 : Math.min(used / allowed, 1);
  const full = !unlimited && used >= allowed;
  return (
    <div className="rounded-xl border border-gray-shadow10 p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-text-black flex items-center gap-2">
          <Icon className="text-brand-blue" /> {title}
        </h3>
        <span
          className={`text-sm font-semibold ${full ? 'text-red-700' : 'text-text-black'}`}
        >
          {used.toLocaleString('en')}
          {unlimited ? '' : ` of ${allowed.toLocaleString('en')}`}
        </span>
      </div>
      {!unlimited && (
        <div
          className="h-2 rounded-full bg-gray-shadow10 overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={allowed}
          aria-valuenow={used}
          aria-label={title}
        >
          <div
            className={`h-full ${full ? 'bg-red-500' : 'bg-brand-green'}`}
            style={{ width: `${share * 100}%` }}
          />
        </div>
      )}
      {children}
    </div>
  );
};

const PlanUsage = ({ data, onChanged }) => {
  const { limits, currency, paymentsReady } = data;
  const [branchCount, setBranchCount] = useState('1');
  const [smsPack, setSmsPack] = useState(SMS_PACKS[0]);
  const [nextExtra, setNextExtra] = useState(
    String(limits?.extraBranchesNext ?? 0)
  );
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  if (!limits || limits.allowance.plan === 'None') return null;
  const { allowance, usage } = limits;
  const paid = allowance.kind === 'paid';

  const pay = async (kind, quantity) => {
    setBusy(kind);
    setMessage(null);
    const r = await startAddonCheckoutService({ kind, quantity });
    if (r.error) {
      setBusy(null);
      setMessage({ error: true, text: r.error });
      return;
    }
    window.location.assign(r.data.authorizationUrl);
  };
  const saveNext = async () => {
    setBusy('next');
    setMessage(null);
    const r = await setExtraBranchesService(Number(nextExtra));
    setBusy(null);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setMessage({ error: false, text: r.message });
    onChanged?.(r.data);
  };
  const branches = Number(branchCount);
  const branchesOk =
    Number.isInteger(branches) && branches >= 1 && branches <= 50;
  // what adding them now costs: the days left of the paid time, at the plan's cost a month (the
  // server charges the same: limits.branchNow, utilities/planLimits.js branchAddonQuote)
  const quote = limits.branchNow;
  const addNow =
    quote && branchesOk
      ? Math.max(
          Math.ceil((branches * quote.costPerMonth * quote.days) / 30),
          quote.minimum
        )
      : null;
  const next = Number(nextExtra);
  const nextOk = Number.isInteger(next) && next >= 0 && next <= 200;

  return (
    <section className="bg-white rounded-xl p-4 md:p-6 flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold text-text-black">
          What your plan allows
        </h2>
        <p className="text-sm text-text-gray">
          {allowance.plan}
          {allowance.kind === 'trial' ? ' (trial)' : ''}: what is in use now.
        </p>
      </div>
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-red-700' : 'text-green-800'}`}
        >
          {message.text}
        </p>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Meter
          Icon={FaStore}
          title="Branches"
          used={usage.branches}
          allowed={allowance.branches}
        >
          <p className="text-xs text-text-gray">
            {allowance.includedBranches} with the plan
            {allowance.extraBranches
              ? ` + ${allowance.extraBranches} extra`
              : ''}
            . Each extra branch is{' '}
            {formatPrice(allowance.extraBranchCost, currency)} a month.
          </p>
          {paid ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={branchCount}
                  onChange={(e) => setBranchCount(e.target.value)}
                  aria-label="Extra branches to add"
                  className="h-9 w-16 rounded-md border border-gray-border px-2 text-sm"
                />
                <button
                  type="button"
                  disabled={!paymentsReady || !branchesOk || Boolean(busy)}
                  onClick={() => pay('branches', branches)}
                  className="h-9 px-3 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
                >
                  {busy === 'branches'
                    ? 'Opening payment…'
                    : addNow !== null
                      ? `Add now · ${formatPrice(addNow, currency)}`
                      : 'Add branches now'}
                </button>
              </div>
              {quote && (
                <p className="text-[11px] text-text-gray">
                  Now you pay only for the {quote.days} day
                  {quote.days === 1 ? '' : 's'} left of what you have paid for
                  (to {formatPlanDate(quote.until)}):{' '}
                  {formatPrice(quote.costPerMonth, currency)} × {quote.days}/30
                  per branch. From your next payment, each is the full{' '}
                  {formatPrice(quote.costPerMonth, currency)} a month.
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t border-gray-shadow10 pt-2">
                <label className="text-xs text-text-gray flex items-center gap-2">
                  Extra branches from the next payment
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={nextExtra}
                    onChange={(e) => setNextExtra(e.target.value)}
                    className="h-8 w-16 rounded-md border border-gray-border px-2 text-sm text-text-black"
                  />
                </label>
                <button
                  type="button"
                  disabled={
                    !nextOk ||
                    next === limits.extraBranchesNext ||
                    Boolean(busy)
                  }
                  onClick={saveNext}
                  className="h-8 px-3 rounded-md border border-brand-blue text-brand-blue text-xs disabled:opacity-40"
                >
                  {busy === 'next' ? 'Saving…' : 'Save'}
                </button>
              </div>
            </>
          ) : (
            <p className="text-xs text-text-gray">
              Extra branches come with a paid plan: choose them when you
              subscribe.
            </p>
          )}
        </Meter>

        <Meter
          Icon={FaUsers}
          title="Staff logins"
          used={usage.users}
          allowed={allowance.users}
        >
          <p className="text-xs text-text-gray">
            {allowance.users === null
              ? 'No limit on your plan.'
              : 'Active users (your own super admin account is not counted). Deactivate someone, or move to a bigger plan, for more.'}
          </p>
        </Meter>

        <Meter
          Icon={FaCommentDots}
          title="SMS this month"
          used={usage.sms.used}
          allowed={allowance.smsPerMonth}
        >
          <p className="text-xs text-text-gray">
            {allowance.smsPerMonth.toLocaleString('en')} a month with the plan ·{' '}
            {usage.sms.credits.toLocaleString('en')} top-up SMS left (they do
            not expire). Sign-in codes always send.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={smsPack}
              onChange={(e) => setSmsPack(Number(e.target.value))}
              aria-label="SMS to buy"
              className="h-9 rounded-md border border-gray-border px-2 text-sm"
            >
              {SMS_PACKS.map((n) => (
                <option key={n} value={n}>
                  {n.toLocaleString('en')} SMS ·{' '}
                  {formatPrice(n * limits.smsTopupPrice, currency)}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!paymentsReady || Boolean(busy)}
              onClick={() => pay('sms', smsPack)}
              className="h-9 px-3 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
            >
              {busy === 'sms' ? 'Opening payment…' : 'Buy SMS'}
            </button>
          </div>
        </Meter>
      </div>
    </section>
  );
};

export default PlanUsage;
