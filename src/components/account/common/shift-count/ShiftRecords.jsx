'use client';
import React, { useState } from 'react';
import { fmt } from '@/components/account/common/stock-take/CountCard';
import {
  approveConversionService,
  rejectConversionService,
} from '@/services/conversionServices';
import {
  approveWasteService,
  rejectWasteService,
} from '@/services/wasteServices';

/*
  Production and waste recorded on a shift. In the shift review (onSettled given) the waiting ones
  are approved or rejected here: the shift cannot close while any wait, because the stock figures
  need them. In Past shifts: every record, with how it was settled.
*/
const STATUS = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
};
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

const Record = ({ record: r, onSettled }) => {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const production = r.kind === 'production';
  const settle = async (approve) => {
    setBusy(true);
    setError('');
    const res = approve
      ? await (production ? approveConversionService : approveWasteService)(
          r._id
        )
      : await (production ? rejectConversionService : rejectWasteService)(
          r._id,
          note
        );
    setBusy(false);
    if (res.error) setError(res.error);
    else onSettled();
  };
  return (
    <li className="py-2 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded bg-gray-100 px-1.5 text-[11px] uppercase text-text-gray">
          {production ? 'Made' : 'Waste'}
        </span>
        <span className="font-medium">
          {fmt(r.quantity)} {r.unit} {r.name}
        </span>
        {r.reason && <span className="text-text-gray">· {r.reason}</span>}
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS[r.status] || ''}`}
        >
          {r.status}
        </span>
      </div>
      <p className="text-[11px] text-text-gray">
        {r.by} · {when(r.at)}
        {r.note ? ` · ${r.note}` : ''}
        {r.reviewedBy ? ` · ${r.status} by ${r.reviewedBy}` : ''}
        {r.reviewNote ? `: ${r.reviewNote}` : ''}
      </p>
      {onSettled && r.status === 'pending' && (
        <div className="flex flex-wrap items-center gap-2">
          {rejecting ? (
            <>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                placeholder="Why is it rejected?"
                aria-label="Why is it rejected"
                className="h-8 flex-1 min-w-40 rounded-md border border-gray-border px-2 text-xs bg-white"
              />
              <button
                type="button"
                disabled={busy || !note.trim()}
                onClick={() => settle(false)}
                className="h-8 px-3 rounded-md bg-red-600 text-white text-xs font-semibold disabled:opacity-50"
              >
                Reject
              </button>
              <button
                type="button"
                onClick={() => setRejecting(false)}
                className="h-8 px-3 rounded-md border border-gray-border bg-white text-xs"
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => settle(true)}
                className="h-8 px-3 rounded-md bg-brand-green text-white text-xs font-semibold disabled:opacity-50"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => setRejecting(true)}
                className="h-8 px-3 rounded-md border border-red-300 text-red-700 bg-white text-xs"
              >
                Reject…
              </button>
            </>
          )}
        </div>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </li>
  );
};

const ShiftRecords = ({ records, onSettled }) => (
  <ul className="flex flex-col divide-y divide-gray-border text-sm text-text-black">
    {records.map((r) => (
      <Record key={r._id} record={r} onSettled={onSettled} />
    ))}
  </ul>
);

export default ShiftRecords;
