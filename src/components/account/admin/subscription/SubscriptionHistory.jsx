'use client';
import React, { useState } from 'react';
import { cancelPeriodService } from '@/services/subscriptionServices';
import {
  formatPlanDate,
  formatPrice,
  CYCLE_LABELS,
  KIND_LABELS,
  PAYMENT_STATUS,
  REFUND_STATUS,
} from './subscriptionFormat';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  Payments made (and tried), and every subscription period the company has had. A paid period that
  has not started can be cancelled for a full refund within refundDays of paying (the server says
  which: periods[].refundable).
*/
const SubscriptionHistory = ({ data, onChanged }) => {
  const [askConfirm, confirmModal] = useConfirm();
  const { payments, periods } = data;
  const now = new Date();
  const [busy, setBusy] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const cancelPeriod = async (period) => {
    const payment = payments.find(
      (p) => String(p.period?.id) === String(period._id)
    );
    const amount = payment ? formatPrice(payment.amount, payment.currency) : '';
    if (
      !(await askConfirm(
        `Cancel the ${period.plan} period starting ${formatPlanDate(period.startDate)}? ${amount ? `${amount} will` : 'The payment will'} be refunded to your card, and automatic renewal will be turned off. Your current plan stays until it ends.`
      ))
    ) {
      return;
    }
    setBusy(period._id);
    setFeedback(null);
    const response = await cancelPeriodService(period._id);
    setBusy(null);
    if (response.error) {
      setFeedback({ error: true, text: response.error });
      return;
    }
    setFeedback({ error: false, text: response.message });
    onChanged(response.data);
  };

  const periodState = (p) => {
    if (p.cancelledAt) return 'Cancelled';
    if (new Date(p.startDate) > now) return 'Booked';
    if (p.endDate && new Date(p.endDate) < now) return 'Ended';
    return 'Running';
  };

  return (
    <section className="bg-white rounded-xl p-4 md:p-6 flex flex-col gap-6">
      {confirmModal}
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold text-text-black">Payments</h2>
        {payments.length === 0 ? (
          <p className="text-sm text-text-gray">No payments yet.</p>
        ) : (
          <div className="overflow-x-auto overflow-y-auto max-h-[20rem] scrollbar-thin relative">
            <table className="w-full text-sm min-w-[36rem]">
              <thead className="bg-gray-shadow10 sticky top-0 z-[10]">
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
                  const status = (p.refund?.status &&
                    REFUND_STATUS[p.refund.status]) ||
                    PAYMENT_STATUS[p.status] || {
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
                        {p.kind === 'sms'
                          ? `${Number(p.quantity || 0).toLocaleString('en')} SMS top-up`
                          : p.kind === 'branches'
                            ? `${p.quantity} extra branch${p.quantity === 1 ? '' : 'es'}`
                            : `${p.plan} · ${CYCLE_LABELS[p.cycle] || p.cycle}`}
                        {p.extraBranches > 0 &&
                          !['sms', 'branches'].includes(p.kind) && (
                            <span className="text-text-gray">
                              {' '}
                              + {p.extraBranches} extra branch
                              {p.extraBranches === 1 ? '' : 'es'}
                            </span>
                          )}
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
                        {p.refund?.status === 'failed' &&
                          p.refund.failureReason && (
                            <p className="text-xs text-text-gray mt-1">
                              {p.refund.failureReason}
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
        {periods.some((p) => p.refundable) && (
          <p className="text-sm text-text-gray">
            A paid period that has not started yet can be cancelled for a full
            refund within {data.refundDays}{' '}
            {data.refundDays === 1 ? 'day' : 'days'} of paying.
          </p>
        )}
        {feedback && (
          <p
            role="status"
            className={`text-sm ${feedback.error ? 'text-red-700' : 'text-green-800'}`}
          >
            {feedback.text}
          </p>
        )}
        {periods.length === 0 ? (
          <p className="text-sm text-text-gray">None yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-shadow10 overflow-auto max-h-[20rem] scrollbar-thin">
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
                <span className="flex flex-col sm:items-end gap-1">
                  <span className="text-text-gray">
                    {formatPlanDate(p.startDate)} –{' '}
                    {p.endDate ? formatPlanDate(p.endDate) : 'no end date'} ·{' '}
                    {periodState(p)}
                    {p.refundStatus &&
                      ` · ${REFUND_STATUS[p.refundStatus]?.label || ''}`}
                  </span>
                  {p.refundable && (
                    <span className="flex flex-row flex-wrap items-center gap-2">
                      <span className="text-xs text-text-gray">
                        Refundable until {formatPlanDate(p.refundableUntil)}
                      </span>
                      <button
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() => cancelPeriod(p)}
                        className="px-3 py-1 rounded-md border border-red-300 text-red-700 text-xs hover:bg-red-50 disabled:opacity-50"
                      >
                        {busy === p._id ? 'Cancelling…' : 'Cancel and refund'}
                      </button>
                    </span>
                  )}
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
