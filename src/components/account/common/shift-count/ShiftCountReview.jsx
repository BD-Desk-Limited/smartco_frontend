'use client';
import React, { useEffect, useState } from 'react';
import { FaSyncAlt } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ShiftRecords from './ShiftRecords';
import { fmt } from '@/components/account/common/stock-take/CountCard';
import {
  fetchShiftCountReviewService,
  saveShiftCountReasonService,
} from '@/services/shiftServices';

/*
  The shift's stock, material by material: opening + issued − returned − sold − used in production
  + made − wasted = expected, against what was counted at the work stations. A difference over the
  limit (the stock take's reason %) needs a reason before the shift closes.
  CountTable is also the closed shift's closing (Past shifts), read-only.
*/
const signed = (n, sign) => (n ? `${sign}${fmt(n)}` : '–');
const pct = (p) =>
  p === null || p === undefined ? '' : `${p > 0 ? '+' : ''}${p}%`;

const ReasonInput = ({ shiftId, row, onSaved }) => {
  const [value, setValue] = useState(row.reason || '');
  const [state, setState] = useState(''); // saving | saved | error text
  const save = async () => {
    if (value.trim() === (row.reason || '')) return;
    setState('saving');
    const r = await saveShiftCountReasonService(shiftId, row.material, value);
    setState(r.error || 'saved');
    if (!r.error) onSaved?.();
  };
  return (
    <span className="flex flex-col gap-0.5">
      <input
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setState('');
        }}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        maxLength={500}
        placeholder={row.overLimit ? 'Reason needed' : 'Reason (optional)'}
        aria-label={`Reason for the difference on ${row.name}`}
        className={`h-8 w-full min-w-40 rounded-md border px-2 text-xs bg-white text-text-black ${row.overLimit && !value.trim() ? 'border-red-400' : 'border-gray-border'}`}
      />
      {state && (
        <span
          className={`text-[11px] ${state === 'saved' || state === 'saving' ? 'text-text-gray' : 'text-red-600'}`}
        >
          {state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : state}
        </span>
      )}
    </span>
  );
};

export const CountTable = ({
  rows,
  reasonPercent,
  shiftId,
  onReason,
  closing,
}) => (
  <div className="overflow-x-auto">
    <table className="w-full text-xs text-text-black">
      <thead>
        <tr className="text-left text-text-gray border-b border-gray-border">
          <th className="py-1 pr-2 font-medium">Material</th>
          <th className="py-1 px-1 font-medium text-right">Opening</th>
          <th className="py-1 px-1 font-medium text-right">Issued</th>
          <th className="py-1 px-1 font-medium text-right">Returned</th>
          <th className="py-1 px-1 font-medium text-right">Sold</th>
          <th className="py-1 px-1 font-medium text-right">Used</th>
          <th className="py-1 px-1 font-medium text-right">Made</th>
          <th className="py-1 px-1 font-medium text-right">Wasted</th>
          <th className="py-1 px-1 font-medium text-right">Expected</th>
          <th className="py-1 px-1 font-medium text-right">Counted</th>
          {closing && (
            <th className="py-1 px-1 font-medium text-right">Closing</th>
          )}
          <th className="py-1 px-1 font-medium text-right">Difference</th>
          <th className="py-1 pl-2 font-medium">Reason</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-border">
        {rows.map((r) => {
          const over =
            r.overLimit ??
            (r.percent !== null &&
              r.percent !== undefined &&
              Math.abs(r.percent) > reasonPercent);
          return (
            <tr key={r.material} className={over ? 'bg-red-50' : undefined}>
              <td className="py-1.5 pr-2">
                <span className="font-medium">{r.name}</span>
                {r.unit && <span className="text-text-gray"> ({r.unit})</span>}
                {r.areas?.length > 0 && (
                  <span className="block text-[11px] text-text-gray">
                    {r.areas
                      .map((a) => `${a.name}: ${fmt(a.quantity)}`)
                      .join(' · ')}
                  </span>
                )}
              </td>
              <td className="py-1.5 px-1 text-right">{fmt(r.opening)}</td>
              <td className="py-1.5 px-1 text-right">
                {signed(r.issued, '+')}
              </td>
              <td className="py-1.5 px-1 text-right">
                {signed(r.returned, '−')}
              </td>
              <td className="py-1.5 px-1 text-right">{signed(r.sold, '−')}</td>
              <td className="py-1.5 px-1 text-right">{signed(r.used, '−')}</td>
              <td className="py-1.5 px-1 text-right">{signed(r.made, '+')}</td>
              <td className="py-1.5 px-1 text-right">
                {signed(r.wasted, '−')}
              </td>
              <td className="py-1.5 px-1 text-right font-medium">
                {fmt(r.expected)}
              </td>
              <td className="py-1.5 px-1 text-right font-medium">
                {r.counted === null ? (
                  <span className="text-text-gray">not counted</span>
                ) : (
                  fmt(r.counted)
                )}
              </td>
              {closing && (
                <td className="py-1.5 px-1 text-right font-semibold">
                  {fmt(r.closing)}
                </td>
              )}
              <td
                className={`py-1.5 px-1 text-right whitespace-nowrap ${over ? 'text-red-700 font-semibold' : ''}`}
              >
                {r.variance === null ? (
                  '–'
                ) : (
                  <>
                    {r.variance > 0 ? '+' : ''}
                    {fmt(r.variance)}
                    <span className="block text-[11px]">{pct(r.percent)}</span>
                  </>
                )}
              </td>
              <td className="py-1.5 pl-2">
                {onReason && r.counted !== null ? (
                  <ReasonInput
                    key={`${r.material}_${r.reason}`}
                    shiftId={shiftId}
                    row={r}
                    onSaved={onReason}
                  />
                ) : (
                  r.reason || ''
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

const ShiftCountReview = ({ shiftId, refreshKey, editable = true }) => {
  const [data, setData] = useState({ key: null, value: null, error: null });
  const [tick, setTick] = useState(0);
  const key = `${shiftId}_${refreshKey ?? ''}_${tick}`;

  useEffect(() => {
    let live = true;
    fetchShiftCountReviewService(shiftId).then((r) => {
      if (live) setData({ key, value: r.data || null, error: r.error || null });
    });
    return () => {
      live = false;
    };
  }, [shiftId, key]);

  // keep what is shown while it refreshes
  if (!data.value && !data.error) return <Spinner />;
  if (data.error && !data.value)
    return <p className="text-sm text-red-600">{data.error}</p>;
  const { rows, reasonPercent, needReasons, status, pending, salesState } =
    data.value;
  const refreshing = data.key !== key;
  const refresh = () => setTick((t) => t + 1);

  return (
    <div className="flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-xs text-text-gray flex-1 min-w-48">
          Expected = opening + issued − returned − sold − used + made − wasted.
          A difference over {reasonPercent}% needs a reason before the shift
          closes.
          {salesState !== 'closed'
            ? ' Sales are still open: sold keeps changing until they end.'
            : ''}
        </p>
        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          className="h-8 px-3 rounded-md border border-brand-blue text-brand-blue bg-white text-xs font-semibold flex items-center gap-1 disabled:opacity-50"
        >
          <FaSyncAlt className={refreshing ? 'animate-spin' : ''} />
          {refreshing ? 'Updating…' : 'Refresh'}
        </button>
      </div>
      {status === 'counting' && needReasons > 0 && (
        <p className="rounded-lg bg-red-50 border border-red-200 text-red-800 px-3 py-2 text-xs">
          {needReasons} material{needReasons === 1 ? '' : 's'} need
          {needReasons === 1 ? 's' : ''} a reason for the difference.
        </p>
      )}
      {pending?.length > 0 && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 flex flex-col gap-1">
          <p className="text-xs font-semibold">
            Waiting for approval: approve or reject before closing the shift
            (they are not in the figures until approved).
          </p>
          <ShiftRecords
            records={pending}
            onSettled={editable ? refresh : undefined}
          />
        </div>
      )}
      {rows.length ? (
        <CountTable
          rows={rows}
          reasonPercent={reasonPercent}
          shiftId={shiftId}
          onReason={editable && status === 'counting' ? refresh : undefined}
        />
      ) : (
        <p className="text-text-gray">Nothing has moved on this shift yet.</p>
      )}
    </div>
  );
};

export default ShiftCountReview;
