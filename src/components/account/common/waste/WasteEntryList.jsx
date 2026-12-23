'use client';
import React, { useEffect, useState } from 'react';
import Spinner from '@/components/account/common/Spinner';
import DayFilter, { todayRange } from '@/components/account/common/DayFilter';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  approveAllWasteService,
  approveWasteService,
  fetchWasteEntriesService,
  rejectWasteService,
} from '@/services/wasteServices';

/*
  The latest waste entries (staff: what they recorded; managers: their branches). A branch manager
  approves (the stock comes off) or rejects (with a reason) what staff recorded, right here; with
  several waiting, "Approve all" approves every one shown.
  version: bump it to reload (after recording one). detailLink(entry): where an entry opens, if any.
  byDay: a date filter, today at first (staff: so the list does not grow without end).
*/
const STATUS = {
  pending: { label: 'Waiting for approval', className: 'text-amber-600' },
  approved: { label: 'Approved', className: 'text-green-600' },
  rejected: { label: 'Rejected', className: 'text-error' },
};
const when = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
const qty = (n) =>
  Number(n || 0).toLocaleString('en', { maximumFractionDigits: 3 });

const WasteEntryList = ({
  version = 0,
  detailLink = null,
  dark = false,
  byDay = false,
}) => {
  const [range, setRange] = useState(todayRange);
  const [data, setData] = useState({ key: null, rows: null });
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(null);
  const [rejecting, setRejecting] = useState(null); // { id, note }
  const [message, setMessage] = useState(null);
  const [confirm, confirmModal] = useConfirm();

  const key = `${version}_${reload}_${byDay ? `${range.from}_${range.to}` : ''}`;
  useEffect(() => {
    let live = true;
    fetchWasteEntriesService(
      byDay ? { from: range.from, to: range.to, limit: 100 } : {}
    ).then((response) => {
      if (live) setData({ key, rows: response.data || [] });
    });
    return () => {
      live = false;
    };
  }, [key, byDay, range.from, range.to]);
  const rows = data.rows;

  const review = async (id, action, note) => {
    setBusy(id);
    setMessage(null);
    const response =
      action === 'approve'
        ? await approveWasteService(id)
        : await rejectWasteService(id, note);
    setBusy(null);
    setMessage({
      error: Boolean(response.error),
      text: response.error || response.message,
    });
    if (!response.error) {
      setRejecting(null);
      setReload((n) => n + 1);
    }
  };

  const waiting = (rows || []).filter((w) => w.canReview);
  const approveAll = async () => {
    const ok = await confirm({
      title: 'Approve all',
      message: `Approve ${waiting.length} waste entries? Each comes off the stock now.`,
      confirmText: `Approve ${waiting.length}`,
      cancelText: 'Cancel',
    });
    if (!ok) return;
    setBusy('all');
    setMessage(null);
    const response = await approveAllWasteService(waiting.map((w) => w._id));
    setBusy(null);
    setMessage({
      error: Boolean(response.error || response.data?.failed?.length),
      text: response.error || response.message,
    });
    setReload((n) => n + 1);
  };

  const filter = byDay && (
    <DayFilter value={range} onChange={setRange} dark={dark} />
  );
  if (!rows || (byDay && data.key !== key && !rows.length)) {
    return (
      <div className="flex flex-col gap-2">
        {filter}
        <Spinner />
      </div>
    );
  }
  if (!rows.length) {
    return (
      <div className="flex flex-col gap-2">
        {filter}
        <p className="text-sm opacity-70">
          {byDay
            ? 'No waste recorded on these days.'
            : 'No waste recorded yet.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {confirmModal}
      {filter}
      {waiting.length > 1 && (
        <button
          type="button"
          onClick={approveAll}
          disabled={busy !== null}
          className="self-start h-9 px-4 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
        >
          {busy === 'all' ? 'Approving…' : `Approve all (${waiting.length})`}
        </button>
      )}
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-error' : 'text-green-600'}`}
        >
          {message.text}
        </p>
      )}
      <ul
        className={`flex flex-col divide-y ${dark ? 'divide-gray-700' : 'divide-gray-border'}`}
      >
        {rows.map((w) => {
          const status = STATUS[w.status] || STATUS.pending;
          const link = detailLink?.(w);
          return (
            <li key={w._id} className="py-2 flex flex-col gap-1 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">
                  {qty(w.quantity)} {w.material.unit} {w.material.name}
                  <span className="font-normal opacity-70">
                    {' '}
                    · {w.reasonLabel}
                    {w.note ? `: ${w.note}` : ''}
                  </span>
                </span>
                <span className={`text-xs font-semibold ${status.className}`}>
                  {status.label}
                </span>
              </div>
              <span className="text-xs opacity-70">
                {when(w.createdAt)} · {w.branch.name} · by {w.recordedBy}
                {w.approvedBy ? ` · approved by ${w.approvedBy}` : ''}
                {w.rejectedBy ? ` · rejected by ${w.rejectedBy}` : ''}
                {w.reviewNote ? ` (${w.reviewNote})` : ''}
                {link && (
                  <>
                    {' · '}
                    <a href={link} className="underline">
                      details
                    </a>
                  </>
                )}
              </span>
              {w.canReview &&
                (rejecting?.id === w._id ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <input
                      value={rejecting.note}
                      onChange={(e) =>
                        setRejecting({ id: w._id, note: e.target.value })
                      }
                      placeholder="Why is it rejected?"
                      maxLength={500}
                      className="h-8 flex-1 min-w-[12rem] rounded-md border border-gray-border px-2 text-sm text-text-black"
                    />
                    <button
                      type="button"
                      disabled={busy === w._id || !rejecting.note.trim()}
                      onClick={() => review(w._id, 'reject', rejecting.note)}
                      className="h-8 px-3 rounded-md border border-red-300 text-red-700 text-xs disabled:opacity-50"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejecting(null)}
                      className="h-8 px-2 text-xs underline"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <span className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy === w._id}
                      onClick={() => review(w._id, 'approve')}
                      className="h-8 px-3 rounded-md bg-brand-green text-white text-xs disabled:opacity-50"
                    >
                      {busy === w._id ? 'Approving…' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      disabled={busy === w._id}
                      onClick={() => setRejecting({ id: w._id, note: '' })}
                      className="h-8 px-3 rounded-md border border-red-300 text-red-700 text-xs disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </span>
                ))}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default WasteEntryList;
