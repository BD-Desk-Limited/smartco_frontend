'use client';
import React, { useEffect, useRef, useState } from 'react';
import { FaHourglassEnd, FaTrashAlt } from 'react-icons/fa';
import {
  fetchMyExpiringBatchesService,
  markExpirySeenService,
} from '@/services/conversionServices';
import SalesPointNotification from './notifications/SalesPointNotification';

/*
  The production station's expiry alerts: what this person made that still has stock and expires
  soon or has expired (server: utilities/expiryAlerts.js). Production staff have no bell, so this
  is how they hear of it. A pop-up note when something new comes up; "Ok" hides that stage until
  the next one (soon -> expired); what was seen stays listed, folded, until it is used up or
  written off. Asked again every 5 minutes and whenever refreshKey changes (a tab change).
    branchId; refreshKey; onRecordWaste(): open the Waste tab
*/
const EVERY_MS = 5 * 60 * 1000;
const fmt = (n) => Number(n).toLocaleString('en', { maximumFractionDigits: 2 });

const ExpiryAlerts = ({ branchId, refreshKey, onRecordWaste }) => {
  const [state, setState] = useState({ branch: null, list: [] });
  const [tick, setTick] = useState(0);
  const [note, setNote] = useState(null);
  const [showSeen, setShowSeen] = useState(false);
  const [busy, setBusy] = useState(null);
  const told = useRef(new Set()); // `${id}:${stage}` already popped up

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') setTick((n) => n + 1);
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!branchId) return undefined;
    let live = true;
    fetchMyExpiringBatchesService(branchId).then((r) => {
      if (!live || r.error) return;
      const list = r.data || [];
      setState({ branch: branchId, list });
      const fresh = list.filter(
        (x) => !x.seen && !told.current.has(`${x._id}:${x.stage}`)
      );
      fresh.forEach((x) => told.current.add(`${x._id}:${x.stage}`));
      if (fresh.length) {
        const expired = fresh.some((x) => x.stage === 'expired');
        setNote({
          type: expired ? 'error' : 'warning',
          title: expired ? 'Something you made has expired' : 'Use these first',
          text:
            fresh.length === 1
              ? `${fresh[0].material.name}: ${fresh[0].stage === 'expired' ? `expired ${fresh[0].when}` : `expires ${fresh[0].when}`}.`
              : `${fresh.length} batches you made are going off. See the list on top.`,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [branchId, refreshKey, tick]);

  const list = state.branch === branchId ? state.list : [];
  if (!list.length) {
    return note ? (
      <SalesPointNotification
        type={note.type}
        title={note.title}
        message={note.text}
        autoCloseDuration={10000}
        onClose={() => setNote(null)}
      />
    ) : null;
  }

  const seeIt = async (x) => {
    setBusy(x._id);
    const r = await markExpirySeenService(x._id, x.stage);
    setBusy(null);
    if (!r.error) {
      setState((prev) => ({
        ...prev,
        list: prev.list.map((y) =>
          y._id === x._id ? { ...y, seen: true } : y
        ),
      }));
    }
  };
  const open = list.filter((x) => !x.seen);
  const seen = list.filter((x) => x.seen);
  const row = (x) => (
    <li
      key={x._id}
      className={`flex flex-wrap items-center gap-2 py-2 ${x.seen ? 'opacity-70' : ''}`}
    >
      <span className="flex-1 min-w-[12rem]">
        <span className="font-semibold uppercase">{x.material.name}</span>{' '}
        <span className="text-xs opacity-80">batch {x.batchNumber}</span>
        <span
          className={`block text-xs ${x.stage === 'expired' ? 'text-error font-semibold' : ''}`}
        >
          {fmt(x.balance)}
          {x.material.unit ? ` ${x.material.unit}` : ''} left ·{' '}
          {x.stage === 'expired' ? `expired ${x.when}` : `expires ${x.when}`}
        </span>
      </span>
      {x.stage === 'expired' && (
        <button
          type="button"
          onClick={onRecordWaste}
          className="h-8 px-3 rounded-md bg-error text-white text-xs font-semibold flex items-center gap-1"
        >
          <FaTrashAlt className="text-[10px]" /> Record waste
        </button>
      )}
      {!x.seen && (
        <button
          type="button"
          disabled={busy === x._id}
          onClick={() => seeIt(x)}
          className="h-8 px-3 rounded-md border border-current text-xs font-semibold disabled:opacity-50"
        >
          Ok
        </button>
      )}
    </li>
  );

  return (
    <>
      {note && (
        <SalesPointNotification
          type={note.type}
          title={note.title}
          message={note.text}
          autoCloseDuration={10000}
          onClose={() => setNote(null)}
        />
      )}
      <section
        aria-label="Expiry alerts"
        className={`max-w-5xl mx-auto mb-3 rounded-xl border px-3 py-2 text-sm ${open.some((x) => x.stage === 'expired') ? 'border-error bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}
      >
        <p className="font-semibold flex items-center gap-2">
          <FaHourglassEnd />
          {open.length
            ? `${open.length} batch${open.length === 1 ? '' : 'es'} you made ${open.length === 1 ? 'is' : 'are'} going off`
            : 'Batches you made that are going off'}
        </p>
        <p className="text-xs opacity-80">
          Use these first. Record what has expired as waste, so the stock stays
          right.
        </p>
        {open.length > 0 && (
          <ul className="divide-y divide-current/20">{open.map(row)}</ul>
        )}
        {seen.length > 0 && (
          <>
            <button
              type="button"
              onClick={() => setShowSeen((v) => !v)}
              className="text-xs underline mt-1"
            >
              {showSeen ? 'Hide' : 'Show'} {seen.length} you have seen
            </button>
            {showSeen && (
              <ul className="divide-y divide-current/20">{seen.map(row)}</ul>
            )}
          </>
        )}
      </section>
    </>
  );
};

export default ExpiryAlerts;
