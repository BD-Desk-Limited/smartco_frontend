'use client';
import React, { useEffect, useState } from 'react';
import {
  applyShiftClosingService,
  fetchShiftClosingsForStockTakeService,
} from '@/services/shiftServices';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  A stock take still counting: shifts at its branch that closed with a count (in the day before it
  started, or since) can give it their work station figures as its WIP count, area by area. Saves
  counting twice when the last shift of the day has just counted. Those figures are marked "from
  shift … closing" on the count cards. Shown only when there is such a shift.
    id: the stock take; onUsed: reload the count
*/
const when = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const FromShiftClosing = ({ id, onUsed }) => {
  const [askConfirm, confirmModal] = useConfirm();
  const [list, setList] = useState(null);
  const [chosen, setChosen] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    fetchShiftClosingsForStockTakeService(id).then((r) => {
      if (live) setList(r.data || []);
    });
    return () => {
      live = false;
    };
  }, [id]);

  if (!list?.length) return null;
  const shift = chosen || list[0]._id;
  const use = async () => {
    const s = list.find((x) => x._id === shift);
    if (
      !(await askConfirm(
        `Use the closing count of shift ${s.number} as the WIP count at the work stations?\n\nFigures already counted at those stations for the same materials are replaced (the old figure is kept in the history).`
      ))
    ) {
      return;
    }
    setBusy(true);
    setMessage(null);
    const r = await applyShiftClosingService(id, shift);
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    const { copied, skipped } = r.data;
    setMessage({
      error: false,
      text: `${copied} WIP figure${copied === 1 ? '' : 's'} taken from shift ${s.number}${skipped ? ` (${skipped} outside this stock take, left out)` : ''}.`,
    });
    onUsed?.();
  };

  return (
    <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-sm text-blue-900 flex flex-col gap-2">
      {confirmModal}
      <p>
        A shift closed with a count of its work stations. Use its figures as
        this stock take&apos;s WIP count instead of counting again.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {list.length > 1 ? (
          <select
            value={shift}
            onChange={(e) => setChosen(e.target.value)}
            aria-label="Shift"
            className="h-9 rounded-md border border-gray-border px-2 bg-white text-text-black"
          >
            {list.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} {s.number} · closed {when(s.closedAt)} · {s.lines}{' '}
                figures
              </option>
            ))}
          </select>
        ) : (
          <span className="font-medium">
            {list[0].name} {list[0].number} · closed {when(list[0].closedAt)} ·{' '}
            {list[0].lines} figures
          </span>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={use}
          className="h-9 px-3 rounded-md bg-brand-blue text-white font-semibold disabled:opacity-50"
        >
          {busy ? 'Using…' : "Use the shift's closing count"}
        </button>
      </div>
      {message && (
        <p className={message.error ? 'text-error' : 'text-green-700'}>
          {message.text}
        </p>
      )}
    </div>
  );
};

export default FromShiftClosing;
