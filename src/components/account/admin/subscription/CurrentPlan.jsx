'use client';
import React, { useState } from 'react';
import { FaCreditCard } from 'react-icons/fa';
import {
  setAutoRenewService,
  removeCardService,
} from '@/services/subscriptionServices';
import {
  formatPlanDate,
  CYCLE_LABELS,
  KIND_LABELS,
} from './subscriptionFormat';
import { useConfirm } from '@/components/account/common/ConfirmModal';

// The plan in force (or why there is none), and its renewal: cancel = automatic renewal off.
const CurrentPlan = ({ data, onChanged }) => {
  const [askConfirm, confirmModal] = useConfirm();
  const { plan, access, billing, graceDays } = data;
  const [busy, setBusy] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const run = async (key, call, confirmText) => {
    if (confirmText && !(await askConfirm(confirmText))) return;
    setBusy(key);
    setFeedback(null);
    const response = await call();
    setBusy(null);
    if (response.error) {
      setFeedback({ error: true, text: response.error });
      return;
    }
    setFeedback({ error: false, text: response.message });
    onChanged(response.data);
  };

  const card = billing.card;
  const ends = formatPlanDate(plan.endsAt);

  return (
    <section className="bg-white rounded-xl p-4 md:p-6 flex flex-col gap-4">
      {confirmModal}
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-xs uppercase tracking-wide text-text-gray">
            Current plan
          </p>
          <h2 className="text-2xl font-bold text-text-black">
            {plan.active ? plan.name : 'No plan'}
            {plan.active && plan.kind && plan.kind !== 'paid' && (
              <span className="ml-2 align-middle text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                {KIND_LABELS[plan.kind]}
              </span>
            )}
          </h2>
          {plan.active ? (
            <p className="text-sm text-text-gray">
              {plan.endsAt
                ? `${plan.daysLeft} ${plan.daysLeft === 1 ? 'day' : 'days'} left, until ${ends}.`
                : 'No end date.'}
              {plan.upcoming &&
                ` Then ${plan.upcoming.plan} from ${formatPlanDate(plan.upcoming.startDate)}.`}
            </p>
          ) : access.status === 'grace' ? (
            <p className="text-sm text-amber-800">
              Your subscription ended on {formatPlanDate(access.lapsedAt)}.
              Staff cannot sign in until you subscribe again. Reports stay open
              to you for {graceDays} days, until{' '}
              {formatPlanDate(access.graceEndsAt)}.
            </p>
          ) : (
            <p className="text-sm text-red-800">
              Your subscription ended on {formatPlanDate(access.lapsedAt)}.
              Subscribe again to bring your account back with all its data, or
              ask us for a copy of your data below.
            </p>
          )}
        </div>

        {plan.active && plan.kind === 'paid' && (
          <div className="flex flex-col gap-1 md:items-end text-sm">
            <span
              className={`self-start md:self-auto text-xs font-semibold px-2 py-0.5 rounded-full ${
                billing.autoRenew
                  ? 'bg-green-100 text-green-800'
                  : 'bg-gray-shadow10 text-text-gray'
              }`}
            >
              {billing.autoRenew
                ? `Renews ${CYCLE_LABELS[billing.cycle]?.toLowerCase() || ''}`
                : 'Will not renew'}
            </span>
            <span className="text-text-gray">
              {billing.autoRenew
                ? `${billing.plan} will be charged before ${ends}.`
                : plan.endsAt
                  ? `Ends on ${ends}.`
                  : ''}
            </span>
          </div>
        )}
      </div>

      {billing.lastRenewalError && (
        <p className="text-sm bg-red-50 text-red-800 rounded-md px-3 py-2">
          The last automatic renewal failed: {billing.lastRenewalError}
          {billing.autoRenew
            ? ' We will try again.'
            : ' Automatic renewal is now off. Pay below to continue.'}
        </p>
      )}

      {card && (
        <div className="flex flex-col md:flex-row md:items-center gap-3 border-t border-gray-shadow10 pt-4">
          <p className="flex-1 flex items-center gap-2 text-sm text-text-black">
            <FaCreditCard className="text-text-gray" aria-hidden />
            <span className="capitalize">
              {card.brand || 'Card'}
            </span> ending {card.last4}
            {card.expMonth && (
              <span className="text-text-gray">
                {' '}
                · expires {card.expMonth}/{String(card.expYear).slice(-2)}
              </span>
            )}
          </p>
          <div className="flex flex-row flex-wrap gap-2">
            {billing.autoRenew ? (
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  run(
                    'cancel',
                    () => setAutoRenewService({ autoRenew: false }),
                    `Cancel your subscription? It will not renew, and stays active until ${ends || 'the end of the period you paid for'}.`
                  )
                }
                className="px-3 py-2 rounded-md border border-red-300 text-red-700 text-sm hover:bg-red-50 disabled:opacity-50"
              >
                {busy === 'cancel' ? 'Cancelling…' : 'Cancel subscription'}
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  run('renew', () => setAutoRenewService({ autoRenew: true }))
                }
                className="px-3 py-2 rounded-md bg-brand-green text-white text-sm hover:bg-green-shadow1 disabled:opacity-50"
              >
                {busy === 'renew' ? 'Turning on…' : 'Turn on automatic renewal'}
              </button>
            )}
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() =>
                run(
                  'card',
                  removeCardService,
                  'Remove the saved card? Automatic renewal goes off with it.'
                )
              }
              className="px-3 py-2 rounded-md border border-gray-shadow10 text-text-gray text-sm hover:bg-gray-shadow10 disabled:opacity-50"
            >
              {busy === 'card' ? 'Removing…' : 'Remove card'}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p
          role="status"
          className={`text-sm ${feedback.error ? 'text-red-700' : 'text-green-800'}`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
};

export default CurrentPlan;
