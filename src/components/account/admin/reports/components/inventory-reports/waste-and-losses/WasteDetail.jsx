'use client';
import React, { useEffect, useState } from 'react';
import { FaArrowLeft, FaCheck, FaTimes } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchWasteDetailService } from '@/services/reportServices';
import {
  approveWasteService,
  rejectWasteService,
} from '@/services/wasteServices';
import { formatCount, formatMoney } from '../../../reportFormat';

/*
  Drill-in from Waste and Losses: one waste entry in full: what, how much, why, who recorded it and
  who approved or rejected it, and once approved the batches it came off and what it cost. A branch
  manager approves (the stock comes off) or rejects (with a reason) one that waits. The material
  opens its own stock page.
*/
const qty = (n) => formatCount(n);
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
const STATUS = {
  approved: { label: 'Approved', className: 'bg-green-100 text-green-800' },
  pending: {
    label: 'Waiting for approval',
    className: 'bg-amber-100 text-amber-800',
  },
  rejected: { label: 'Rejected', className: 'bg-red-100 text-red-800' },
};

const WasteDetail = ({ id, onBack, openDetail }) => {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    fetchWasteDetailService(id).then((response) => {
      if (live) {
        setResult({
          key: `${id}:${version}`,
          data: response.data || null,
          error: response.error || null,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [id, version]);

  const data = result.data;
  const loading = result.key !== `${id}:${version}`;
  const money = (v) => formatMoney(v, data?.currency);

  const review = async (action) => {
    setMessage(null);
    if (action === 'reject' && !reason.trim()) {
      setMessage({ error: true, text: 'Say why it is rejected.' });
      return;
    }
    setBusy(action);
    const response =
      action === 'approve'
        ? await approveWasteService(id)
        : await rejectWasteService(id, reason.trim());
    setBusy(null);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    setMessage({ error: false, text: response.message });
    setRejecting(false);
    setVersion((v) => v + 1);
  };

  const back = (
    <button
      type="button"
      onClick={onBack}
      className="self-start flex items-center gap-2 text-sm text-brand-blue hover:underline"
    >
      <FaArrowLeft /> Back
    </button>
  );

  if (loading && !data) return <Spinner />;
  if (!data) {
    return (
      <div className="flex flex-col gap-3 p-2 md:p-4">
        {back}
        <ErrorInterface error={result.error || 'Could not load it.'} />
      </div>
    );
  }
  const status = STATUS[data.status] || STATUS.pending;

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      {back}
      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4 text-text-black">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-text-gray">
              Waste · {data.branch.name} · {when(data.createdAt)}
            </p>
            <h2 className="text-xl font-semibold">
              {qty(data.quantity)} {data.material.unit}{' '}
              <button
                type="button"
                onClick={() =>
                  openDetail('material-stock-levels', {
                    kind: 'stock',
                    itemKind: 'material',
                    item: data.material,
                    branch: data.branch,
                  })
                }
                className="uppercase text-brand-blue hover:underline"
              >
                {data.material.name}
              </button>{' '}
              · {data.reasonLabel}
            </h2>
            {data.note && <p className="text-sm text-text-gray">{data.note}</p>}
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
          >
            {status.label}
          </span>
        </div>

        <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          <div>
            <dt className="text-[11px] text-text-gray">Recorded by</dt>
            <dd className="font-medium">{data.recordedBy || '—'}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-text-gray">
              {data.status === 'rejected' ? 'Rejected by' : 'Approved by'}
            </dt>
            <dd className="font-medium">
              {data.status === 'approved'
                ? `${data.approvedBy || '—'}, ${when(data.approvedAt)}`
                : data.status === 'rejected'
                  ? `${data.rejectedBy || '—'}, ${when(data.rejectedAt)}`
                  : 'Not yet'}
            </dd>
          </div>
          <div>
            <dt className="text-[11px] text-text-gray">Cost</dt>
            <dd className="font-medium text-error">
              {data.status === 'approved' ? money(data.cost) : 'When approved'}
            </dd>
          </div>
        </dl>
        {data.reviewNote && (
          <p className="text-sm text-amber-800">
            Rejected because: {data.reviewNote}
          </p>
        )}

        {data.canReview && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex flex-col gap-2">
            <p className="text-sm text-amber-900">
              This is waiting for your approval. Approving takes it off the
              stock.
            </p>
            {rejecting && (
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Why is it rejected? (e.g. the item was found)"
                className="w-full rounded-md border border-gray-border p-2 text-sm"
              />
            )}
            <div className="flex flex-wrap gap-2">
              {!rejecting && (
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => review('approve')}
                  className="h-9 px-4 rounded-md bg-brand-green text-white text-sm flex items-center gap-2 disabled:opacity-50"
                >
                  <FaCheck /> {busy === 'approve' ? 'Approving…' : 'Approve'}
                </button>
              )}
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  rejecting ? review('reject') : setRejecting(true)
                }
                className="h-9 px-4 rounded-md border border-red-300 text-red-700 text-sm flex items-center gap-2 disabled:opacity-50"
              >
                <FaTimes />{' '}
                {busy === 'reject'
                  ? 'Rejecting…'
                  : rejecting
                    ? 'Reject with this reason'
                    : 'Reject'}
              </button>
              {rejecting && (
                <button
                  type="button"
                  onClick={() => setRejecting(false)}
                  className="h-9 px-3 text-sm text-text-gray hover:underline"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        )}
        {message && (
          <p
            role="status"
            className={`text-sm ${message.error ? 'text-error' : 'text-green-800'}`}
          >
            {message.text}
          </p>
        )}
      </section>

      {data.batches.length > 0 && (
        <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-2 text-text-black">
          <h3 className="text-sm font-semibold">Taken from</h3>
          <ul className="text-sm flex flex-col gap-1">
            {data.batches.map((b, i) => (
              <li key={`${b.batch._id}-${i}`}>
                <span className="font-mono">{b.batch.number || '—'}</span>:{' '}
                {qty(b.quantity)} {data.material.unit} at {money(b.unitCost)}
                {b.provisional && (
                  <span className="text-amber-700">
                    {' '}
                    (provisional: settled when stock comes in)
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default WasteDetail;
