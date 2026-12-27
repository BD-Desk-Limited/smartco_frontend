'use client';
import React, { useEffect, useState } from 'react';
import { FaCheck, FaClock, FaRegStickyNote, FaTimes } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import { commaNumberFormat } from '@/utilities/numbersUtils';
import {
  answerOrderApprovalService,
  fetchOrderApprovalsService,
} from '@/services/onlineStoreServices';

/*
  The overview's "Big orders" tab: online orders with more of one product than a branch's limit
  (Store settings: big orders), waiting for a manager's OK before the customer pays. Accept (the
  customer is sent to pay) or refuse, with an optional note the customer sees. Not answered by its
  time: refused by itself, and the customer told. Below: those answered in the last 7 days.
  The branch's managers and the admins also get a bell notification for each.
  Backend: controllers/onlineOrderApprovalController.js.
*/
const REFRESH_MS = 60000;
const when = (d) =>
  d
    ? new Date(d).toLocaleString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '-';
const money = (o, n) =>
  `${o?.currency?.symbol || '₦'}${commaNumberFormat(n || 0, 2)}`;
const minutesLeft = (by, now) =>
  Math.max(0, Math.round((new Date(by).getTime() - now) / 60000));

const Waiting = ({ o, now, onAnswered }) => {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const left = minutesLeft(o.approval.by, now);
  const answer = async (accept) => {
    setBusy(accept ? 'accept' : 'refuse');
    setError(null);
    const r = await answerOrderApprovalService(o._id, accept, note.trim());
    setBusy(null);
    if (r.error) {
      setError(r.error);
      return;
    }
    onAnswered(r.message);
  };
  return (
    <li className="rounded-xl border border-gray-border p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">
            {o.orderNumber} · {o.contact.name || 'Online customer'}
            <span className="font-normal text-text-gray">
              {' '}
              · {o.branchName}
            </span>
          </p>
          <p className="text-sm text-text-gray">
            Pick up <b>{when(o.pickup.at)}</b> ·{' '}
            {money(o, o.amounts.items - (o.amounts.discount || 0))}
          </p>
        </div>
        <span
          className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
            left <= 5
              ? 'bg-red-100 text-red-700'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          <FaClock aria-hidden="true" />
          {left > 0 ? `Answer within ${left} min` : 'Answer now'}
        </span>
      </div>
      <p className="text-xs text-text-gray">
        Over the branch&apos;s limit: {o.approval.products.join(', ')}
      </p>
      <ul className="text-sm divide-y divide-gray-border border-y border-gray-border">
        {o.items.map((l, i) => (
          <li key={i} className="py-1.5 flex justify-between gap-2">
            <span>
              <b>{l.quantity} ×</b> {l.name}
              {l.choices.length > 0 && (
                <span className="block text-xs text-text-gray">
                  {l.choices.join(', ')}
                </span>
              )}
              {l.prepMinutes > 0 && (
                <span className="block text-xs text-text-gray">
                  Made to order · usually {l.prepMinutes} min
                </span>
              )}
            </span>
            <span>{money(o, l.lineTotal)}</span>
          </li>
        ))}
      </ul>
      {o.reward?.products?.length > 0 && (
        <ul className="text-sm text-emerald-800">
          {o.reward.products.map((p, i) => (
            <li key={i}>
              <b>{p.quantity} ×</b> {p.name}
              {p.choices.length > 0 &&
                ` (${p.choices.map((c) => c.name).join(', ')})`}{' '}
              · free (reward)
            </li>
          ))}
        </ul>
      )}
      {o.note && (
        <p className="rounded bg-amber-50 border border-amber-200 p-2 text-sm flex gap-2">
          <FaRegStickyNote className="mt-0.5 shrink-0 text-amber-700" />
          <span>
            <b>Customer&apos;s note: </b>
            {o.note}
          </span>
        </p>
      )}
      <label className="text-sm flex flex-col gap-1">
        <span className="text-text-gray">
          A note to the customer (optional, they see it)
        </span>
        <input
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Collect at the side door / We're short of flour that day"
          className="rounded-lg border border-gray-border px-3 py-2"
        />
      </label>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => answer(true)}
          className="flex items-center gap-1 rounded-lg bg-brand-green px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          <FaCheck aria-hidden="true" />
          {busy === 'accept' ? 'Accepting…' : 'Accept'}
        </button>
        <button
          type="button"
          disabled={Boolean(busy)}
          onClick={() => answer(false)}
          className="flex items-center gap-1 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 disabled:opacity-50"
        >
          <FaTimes aria-hidden="true" />
          {busy === 'refuse' ? 'Refusing…' : 'Refuse'}
        </button>
      </div>
      <p className="text-xs text-text-gray">
        Accepted: the customer is asked to pay within the branch&apos;s “pay
        within” time, then it is booked like any order. Check the stock and your
        preparation time before you accept.
      </p>
    </li>
  );
};

const outcome = (o) => {
  if (o.approval.accepted) return 'Accepted';
  return o.approval.auto ? 'Not answered in time (refused)' : 'Refused';
};

const StoreApprovals = ({ onCount }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [reload, setReload] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetchOrderApprovalsService().then((r) => {
        if (!alive) return;
        setNow(Date.now());
        if (r.error) setError(r.error);
        else {
          setError(null);
          setData(r.data);
          onCount?.(r.data.counts.waiting);
        }
      });
    load();
    const every = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(every);
    };
  }, [reload, onCount]);

  if (error && !data)
    return <p className="p-3 text-sm text-red-700">{error}</p>;
  if (!data) return <Spinner />;

  return (
    <div className="p-3 flex flex-col gap-4">
      <p className="text-xs text-text-gray max-w-2xl">
        Orders with more of one product than a branch allows (Store settings, on
        each branch) wait here for your OK before the customer pays. Nobody
        answers in time: the order is refused and the customer is told.
      </p>
      {message && <p className="text-sm text-green-800">{message}</p>}
      {data.waiting.length ? (
        <ul className="flex flex-col gap-3">
          {data.waiting.map((o) => (
            <Waiting
              key={o._id}
              o={o}
              now={now}
              onAnswered={(text) => {
                setMessage(text);
                setReload((n) => n + 1);
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-text-gray">No big orders waiting.</p>
      )}

      {data.answered.length > 0 && (
        <div className="overflow-x-auto">
          <h3 className="font-semibold text-sm mb-1">
            Answered in the last 7 days
          </h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-text-gray">
                <th className="px-3 py-2 font-medium">Order</th>
                <th className="px-3 py-2 font-medium">Branch</th>
                <th className="px-3 py-2 font-medium">Pick-up</th>
                <th className="px-3 py-2 font-medium">Answer</th>
                <th className="px-3 py-2 font-medium">By</th>
                <th className="px-3 py-2 font-medium">Note</th>
              </tr>
            </thead>
            <tbody>
              {data.answered.map((o) => (
                <tr key={o._id} className="border-t border-gray-border">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {o.orderNumber} · {o.contact.name}
                  </td>
                  <td className="px-3 py-2">{o.branchName}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {when(o.pickup.at)}
                  </td>
                  <td className="px-3 py-2">{outcome(o)}</td>
                  <td className="px-3 py-2">
                    {o.approval.answeredBy || (o.approval.auto ? '-' : '')}
                  </td>
                  <td className="px-3 py-2 text-text-gray">
                    {o.approval.note || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default StoreApprovals;
