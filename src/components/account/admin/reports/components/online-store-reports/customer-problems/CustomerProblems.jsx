'use client';
import React, { useEffect, useState } from 'react';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchCustomerProblemsService } from '@/services/reportServices';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';
import { Kpi } from '../../staff-reports/cashier-scorecard/CashierScorecard';

/*
  Online Store Reports > "Customer problems" (Pro: 'online_store'): problems customers reported
  to SmartCo customer care about their online orders (in the SmartCo app, up to 48 hours after an
  order ends), by the day reported. Where each stands and SmartCo's reply once closed. Never the
  customer's own words or contact details. What SmartCo care refunded to the customer from a
  problem shows on its row ("Refunded by SmartCo") and in all. Branch managers are told (the bell) when one is
  reported and when SmartCo closes it. (controllers/onlineStoreReportController.js customerProblems)
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
export const PROBLEM = {
  not_received: 'Order not received',
  wrong_items: 'Wrong or missing items',
  quality: 'Quality',
  charged_wrong: 'Charged wrongly',
  other: 'Something else',
};
export const PROBLEM_STATUS = {
  open: 'With SmartCo care',
  in_review: 'SmartCo care is looking into it',
  resolved: 'Resolved',
  rejected: 'Closed: not upheld',
};
const STATUS_TONE = {
  open: 'bg-amber-100 text-amber-800',
  in_review: 'bg-blue-100 text-blue-800',
  resolved: 'bg-green-100 text-green-800',
  rejected: 'bg-gray-shadow10 text-text-gray',
};
const when = (d) =>
  d
    ? new Date(d).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '-';

const Section = ({ title, note, children }) => (
  <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
    <div className="px-3 sm:px-4 pt-3">
      <h3 className="font-semibold">{title}</h3>
      {note && <p className="text-xs text-text-gray">{note}</p>}
    </div>
    {children}
  </section>
);

// a single-series bar inside a table row (one colour; the number beside it says the value)
const Bar = ({ value, max }) => (
  <div className="h-2.5 min-w-[120px] flex-1 rounded-full bg-gray-shadow10 overflow-hidden">
    <div
      className="h-full rounded-full bg-brand-green"
      style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%` }}
    />
  </div>
);

const CustomerProblems = ({ filters, onLoaded }) => {
  const { from, to, branchIds } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchCustomerProblemsService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      setData(response.data || null);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const periodName = rangeLabel(from, to);

  useEffect(() => {
    if (!data) return;
    const s = data.summary;
    const open = s.open + s.inReview;
    let insight = s.reported
      ? `${periodName}: customers reported ${formatCount(s.reported)} problem(s) with online orders to SmartCo care.`
      : `${periodName}: no problems reported by customers.`;
    if (open) insight += ` ${open} still open.`;
    if (s.resolved) insight += ` ${s.resolved} resolved.`;
    if (s.rejected) insight += ` ${s.rejected} closed as not upheld.`;
    if (s.smartcoRefunded > 0)
      insight += ` SmartCo refunded customers ${formatMoney(s.smartcoRefunded, data.currency)}.`;
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Customer problems',
        fileName: `customer-problems_${from}_${to}`,
        metadata: {
          Report: 'Customer problems (reported to SmartCo customer care)',
          Period: periodName,
          Generated: new Date().toLocaleString(),
        },
        data: data.rows.map((p) => ({
          Order: p.orderNumber,
          Branch: p.branchName,
          Reported: new Date(p.reportedAt).toLocaleString(),
          Problem: PROBLEM[p.reason] || p.reason,
          Status: PROBLEM_STATUS[p.status] || p.status,
          Closed:
            p.answeredAt && p.reply
              ? new Date(p.answeredAt).toLocaleString()
              : '',
          "SmartCo's reply": p.reply || '',
          'Refunded by SmartCo': p.smartcoRefunded || 0,
        })),
      },
    });
  }, [data, periodName, from, to, onLoaded]);

  if (error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 bg-white">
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

  const s = data.summary;
  const reasons = Object.entries(s.byReason || {}).sort((a, b) => b[1] - a[1]);
  const maxReason = Math.max(0, ...reasons.map(([, n]) => n));

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      <p className="px-3 sm:px-5 text-xs text-text-gray max-w-2xl">
        Problems customers reported about their online orders to SmartCo
        customer care in the SmartCo app (up to 48 hours after an order is
        collected, cancelled or refunded), by the day reported. SmartCo care
        looks into each one and may contact the branch. Branch managers are told
        when one is reported and when SmartCo closes it.
      </p>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
        <Kpi
          label="Reported"
          value={formatCount(s.reported)}
          note="in the period"
        />
        <Kpi
          label="Open"
          value={formatCount(s.open + s.inReview)}
          note={
            s.inReview ? `${s.inReview} being looked into` : 'with SmartCo care'
          }
        />
        <Kpi
          label="Resolved"
          value={formatCount(s.resolved)}
          note="by SmartCo care"
        />
        <Kpi
          label="Closed: not upheld"
          value={formatCount(s.rejected)}
          note="SmartCo found no fault"
        />
      </section>
      {s.smartcoRefunded > 0 && (
        <p className="px-3 sm:px-5 text-sm leading-snug">
          SmartCo refunded customers{' '}
          <b>{formatMoney(s.smartcoRefunded, data.currency)}</b> on these
          problems.
        </p>
      )}

      {reasons.length > 0 && (
        <Section title="What went wrong">
          <table className="w-full text-sm mt-2">
            <tbody>
              {reasons.map(([k, n]) => (
                <tr key={k} className="border-t border-gray-border">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {PROBLEM[k] || k}
                  </td>
                  <td className="px-3 py-2 w-full">
                    <Bar value={n} max={maxReason} />
                  </td>
                  <td className="px-3 py-2 text-right font-medium">
                    {formatCount(n)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {data.byBranch.length > 1 && (
        <Section title="By branch">
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Branch</th>
                <th className={`${th} text-right`}>Reported</th>
                <th className={`${th} text-right`}>Open</th>
                <th className={`${th} text-right`}>Closed</th>
              </tr>
            </thead>
            <tbody>
              {data.byBranch.map((b) => (
                <tr key={b.branchId} className="border-t border-gray-border">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {b.branchName}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {formatCount(b.reported)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {formatCount(b.open)}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {formatCount(b.closed)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <Section
        title="Problems"
        note={
          data.shownAll
            ? 'Newest first. SmartCo’s reply is shown once a problem is closed.'
            : `The newest ${data.rows.length} of ${formatCount(s.reported)}: choose a shorter period to see the rest.`
        }
      >
        {data.rows.length === 0 ? (
          <p className="px-3 sm:px-4 py-4 text-sm text-text-gray">
            No problems reported in this period.
          </p>
        ) : (
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Order</th>
                <th className={`${th} text-left`}>Branch</th>
                <th className={`${th} text-left`}>Reported</th>
                <th className={`${th} text-left`}>Problem</th>
                <th className={`${th} text-left`}>Status</th>
                <th className={`${th} text-left`}>SmartCo’s reply</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((p) => (
                <tr
                  key={p._id}
                  className="border-t border-gray-border align-top"
                >
                  <td className="px-3 py-2 font-medium whitespace-nowrap">
                    {p.orderNumber}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {p.branchName}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {when(p.reportedAt)}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {PROBLEM[p.reason] || p.reason}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[p.status] || ''}`}
                    >
                      {PROBLEM_STATUS[p.status] || p.status}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-text-gray min-w-[220px]">
                    {p.reply || '-'}
                    {p.reply && p.answeredAt && (
                      <span className="block text-xs">
                        {when(p.answeredAt)}
                      </span>
                    )}
                    {p.smartcoRefunded > 0 && (
                      <span className="mt-1 block text-xs font-medium text-text-black">
                        Refunded by SmartCo:{' '}
                        {formatMoney(p.smartcoRefunded, data.currency)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </div>
  );
};

export default CustomerProblems;
