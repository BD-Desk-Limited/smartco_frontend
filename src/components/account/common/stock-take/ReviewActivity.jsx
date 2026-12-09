'use client';
import React, { useState } from 'react';
import {
  FaBoxes,
  FaCashRegister,
  FaIndustry,
  FaShoppingCart,
  FaTrashAlt,
  FaTruck,
} from 'react-icons/fa';
import { fmt } from './CountCard';

/*
  The review's activity (utilities/stockReview.js): the purchases, transfers, production and waste
  of the counted items since the last stock take, the sales entered after the count, and what is
  waiting. In one place, the reviewer:
    - approves or rejects production and waste waiting for approval, accepts or disputes
      transfers waiting to be received here (the stock take cannot be posted until they are done)
    - ticks the entries that reached the system after the count but happened before it
      (ticked ones change what was expected)
  onLate(key, include), onWaiting(row, approve, note), onTransfer(row, 'accept' | 'dispute', note)
*/
const KIND = {
  sale: { label: 'Sale', Icon: FaCashRegister },
  purchase: { label: 'Purchase', Icon: FaShoppingCart },
  transferIn: { label: 'Transfer in', Icon: FaTruck },
  transferOut: { label: 'Transfer out', Icon: FaTruck },
  conversion: { label: 'Production', Icon: FaIndustry },
  waste: { label: 'Waste', Icon: FaTrashAlt },
};
const STATUS = {
  waiting: {
    label: 'Waiting for approval',
    className: 'bg-amber-100 text-amber-800',
  },
  'on its way': {
    label: 'On its way',
    className: 'bg-blue-100 text-brand-blue',
  },
  disputed: { label: 'Disputed', className: 'bg-red-100 text-red-800' },
};
// what ticking a late entry means, by kind
const LATE_HINT = {
  sale: 'Sold before the count, entered after it.',
  purchase: 'Supplied before the count, entered after it.',
  transferIn:
    'Raised before the count, received after it. Tick it if it was here when counted.',
  transferOut: 'Raised before the count. Tick it if it had left when counted.',
  conversion: 'Recorded before the count, approved after it.',
  waste: 'Recorded before the count, approved after it.',
};
const FILTERS = [
  { value: 'needs', label: 'Needs you' },
  { value: 'late', label: 'Entered late' },
  { value: 'all', label: 'All' },
];

const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;
const needsYou = (a) => a.late || a.actions.length > 0;

// approve / reject (production, waste) or accept / dispute (a transfer coming here)
const WaitingActions = ({ row, busy, onWaiting, onTransfer }) => {
  const [refusing, setRefusing] = useState(false);
  const [note, setNote] = useState('');
  const transfer = row.kind === 'transferIn';
  const yes = () =>
    transfer ? onTransfer(row, 'accept') : onWaiting(row, true);
  const no = () =>
    transfer
      ? onTransfer(row, 'dispute', note.trim())
      : onWaiting(row, false, note.trim());
  if (refusing) {
    return (
      <div className="flex flex-wrap items-center gap-2 mt-2">
        <input
          value={note}
          maxLength={500}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            transfer ? 'What is wrong with it?' : 'Why? (sent back to fix)'
          }
          aria-label="Reason"
          className="h-9 flex-1 min-w-[12rem] rounded-md border border-gray-border px-2 text-sm"
        />
        <button
          type="button"
          onClick={() => setRefusing(false)}
          className="h-9 px-3 text-sm text-text-gray hover:underline"
        >
          Back
        </button>
        <button
          type="button"
          disabled={busy || !note.trim()}
          onClick={no}
          className="h-9 px-3 rounded-md bg-error text-white text-sm disabled:opacity-40"
        >
          {transfer ? 'Dispute' : 'Reject'}
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      <button
        type="button"
        disabled={busy}
        onClick={yes}
        className="h-9 px-3 rounded-md bg-brand-green text-white text-sm disabled:opacity-40"
      >
        {transfer ? 'Accept (received)' : 'Approve'}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => setRefusing(true)}
        className="h-9 px-3 rounded-md border border-red-300 text-red-700 text-sm disabled:opacity-40"
      >
        {transfer ? 'Dispute' : 'Reject'}
      </button>
    </div>
  );
};

const ActivityRow = ({ row, busy, onLate, onWaiting, onTransfer }) => {
  const kind = KIND[row.kind] || { label: row.kind, Icon: FaBoxes };
  const KindIcon = kind.Icon;
  const status = STATUS[row.status];
  return (
    <li className="py-2 flex gap-3 text-sm">
      <KindIcon className="mt-1 text-text-gray shrink-0" aria-hidden />
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">{row.label}</span>
          {status && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.className}`}
            >
              {status.label}
            </span>
          )}
          {row.late && (
            <span className="rounded-full bg-purple-100 text-purple-800 px-2 py-0.5 text-[11px] font-semibold">
              Entered after the count
            </span>
          )}
        </div>
        <p className="text-xs text-text-gray">
          {kind.label} · {when(row.happened)}
          {row.by ? ` · ${row.by}` : ''}
          {row.at && row.late ? ` · entered ${when(row.at)}` : ''}
          {row.note ? ` · “${row.note}”` : ''}
        </p>
        <p className="text-xs capitalize">
          {row.materials
            .map((m) => `${m.name} ${signed(m.quantity)} ${m.unit}`)
            .join(', ')}
        </p>
        {row.late && (
          <label className="flex items-start gap-2 mt-1 text-xs">
            <input
              type="checkbox"
              checked={row.include}
              disabled={busy}
              onChange={(e) => onLate(row.key, e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium">Happened before the count</span>{' '}
              <span className="text-text-gray">
                {LATE_HINT[row.kind]}
                {row.include ? ' Counted in what was expected.' : ''}
              </span>
            </span>
          </label>
        )}
        {row.actions.length > 0 && (
          <WaitingActions
            row={row}
            busy={busy}
            onWaiting={onWaiting}
            onTransfer={onTransfer}
          />
        )}
        {row.status === 'disputed' && row.kind === 'transferIn' && (
          <p className="text-xs text-text-gray mt-1">
            Waiting for the sending branch to reply or cancel it.
          </p>
        )}
      </div>
    </li>
  );
};

const ReviewActivity = ({
  activity,
  total,
  busy,
  onLate,
  onWaiting,
  onTransfer,
}) => {
  const needs = activity.filter(needsYou).length;
  const late = activity.filter((a) => a.late).length;
  const [filter, setFilter] = useState(needs ? 'needs' : 'all');
  if (!activity.length) return null;
  const counts = { needs, late, all: activity.length };
  const shown = activity.filter((a) =>
    filter === 'needs' ? needsYou(a) : filter === 'late' ? a.late : true
  );
  return (
    <section className="bg-white rounded-xl border border-gray-border p-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-sm">
          Activity since the last stock take
        </h2>
        <div
          className="flex rounded-md border border-gray-border overflow-hidden text-xs"
          role="group"
          aria-label="Show"
        >
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setFilter(f.value)}
              aria-pressed={filter === f.value}
              className={`h-8 px-3 ${filter === f.value ? 'bg-brand-blue text-white' : ''}`}
            >
              {f.label} ({counts[f.value]})
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-text-gray">
        Purchases, transfers, production and waste of the counted items, and
        sales entered after the count. Approve what is waiting here: the stock
        take cannot be posted until it is done. Tick what happened before the
        count but reached the system after it.
      </p>
      {shown.length === 0 ? (
        <p className="text-sm text-text-gray py-2">Nothing needs you here.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-gray-border">
          {shown.map((row) => (
            <ActivityRow
              key={row.key}
              row={row}
              busy={busy}
              onLate={onLate}
              onWaiting={onWaiting}
              onTransfer={onTransfer}
            />
          ))}
        </ul>
      )}
      {total > activity.length && (
        <p className="text-xs text-text-gray">
          Showing the latest {activity.length} of {total}.
        </p>
      )}
    </section>
  );
};

export default ReviewActivity;
