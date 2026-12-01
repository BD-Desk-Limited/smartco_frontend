'use client';
import React from 'react';
import {
  formatPlanDate,
  formatPrice,
  CYCLE_LABELS,
  KIND_LABELS,
  PAYMENT_STATUS,
} from './subscriptionFormat';

// Payments made (and tried), and every subscription period the company has had.
const SubscriptionHistory = ({ data }) => {
  const { payments, periods } = data;
  const now = new Date();

  const periodState = (p) => {
    if (p.cancelledAt) return 'Cancelled';
    if (new Date(p.startDate) > now) return 'Booked';
    if (p.endDate && new Date(p.endDate) < now) return 'Ended';
    return 'Running';
  };

  return (
    <section className="bg-white rounded-xl p-4 md:p-6 flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-text-black">Payments</h2>
        {payments.length === 0 ? (
          <p className="text-sm text-text-gray">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[36rem]">
              <thead>
                <tr className="text-left text-text-gray border-b border-gray-shadow10">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Plan</th>
                  <th className="py-2 pr-3 font-medium">Covers</th>
                  <th className="py-2 pr-3 font-medium text-right">Amount</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => {
                  const status = PAYMENT_STATUS[p.status] || {
                    label: p.status,
                    className: '',
                  };
                  return (
                    <tr
                      key={p.reference}
                      className="border-b border-gray-shadow10 last:border-0 align-top"
                    >
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {formatPlanDate(p.paidAt || p.createdAt)}
                      </td>
                      <td className="py-2 pr-3">
                        {p.plan} · {CYCLE_LABELS[p.cycle] || p.cycle}
                        {p.kind === 'renewal' && (
                          <span className="text-text-gray"> (renewal)</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap text-text-gray">
                        {p.period?.startDate
                          ? `${formatPlanDate(p.period.startDate)} – ${formatPlanDate(p.period.endDate)}`
                          : '—'}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {formatPrice(p.amount, p.currency)}
                      </td>
                      <td className="py-2">
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${status.className}`}
                        >
                          {status.label}
                        </span>
                        {p.status === 'failed' && p.failureReason && (
                          <p className="text-xs text-text-gray mt-1">
                            {p.failureReason}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-text-black">
          Subscription periods
        </h2>
        {periods.length === 0 ? (
          <p className="text-sm text-text-gray">None yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-shadow10">
            {periods.map((p) => (
              <li
                key={p._id}
                className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-sm"
              >
                <span className="text-text-black">
                  {p.plan}{' '}
                  <span className="text-text-gray">
                    · {KIND_LABELS[p.kind] || p.kind}
                  </span>
                </span>
                <span className="text-text-gray">
                  {formatPlanDate(p.startDate)} –{' '}
                  {p.endDate ? formatPlanDate(p.endDate) : 'no end date'} ·{' '}
                  {periodState(p)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};

export default SubscriptionHistory;
