'use client';
import React, { useEffect, useState } from 'react';
import { FaPlus, FaTrashAlt } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import { fetchCountListsService } from '@/services/stockSetupServices';
import {
  fetchSchedulesService,
  removeScheduleService,
  saveScheduleService,
} from '@/services/stockTakeServices';

/*
  A branch's count schedule: how often it counts everything (a full count) or a count list. A count
  is due that long after the last posted stock take of the same kind started; after that day it is
  overdue (shown on the dashboard and in the report above). Admins and the branch's managers set it.
*/
export const FREQUENCIES = [
  { value: 'daily', label: 'Daily' },
  { value: 'every2days', label: 'Every 2 days' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'custom', label: 'Every … days' },
];
export const SCHEDULE_STATE = {
  never: { label: 'Never counted', className: 'bg-red-100 text-red-800' },
  overdue: { label: 'Overdue', className: 'bg-red-100 text-red-800' },
  due: { label: 'Due today', className: 'bg-amber-100 text-amber-800' },
  counting: { label: 'Counting', className: 'bg-blue-100 text-brand-blue' },
  ok: { label: 'On time', className: 'bg-green-100 text-green-800' },
};
const dayText = (day) =>
  new Date(`${day}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });

// "2 days late", "due 10 Dec" ...
export const scheduleNote = (s) =>
  s.state === 'never'
    ? 'No stock take of this kind posted yet'
    : s.state === 'overdue'
      ? `${s.daysLate} day${s.daysLate === 1 ? '' : 's'} late (was due ${dayText(s.dueDay)})`
      : s.state === 'counting'
        ? `${s.open?.number || 'A stock take'} is open`
        : s.state === 'due'
          ? 'Due today'
          : `Next due ${dayText(s.dueDay)}`;

export const StateChip = ({ state }) => (
  <span
    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${SCHEDULE_STATE[state]?.className || ''}`}
  >
    {SCHEDULE_STATE[state]?.label || state}
  </span>
);

const EMPTY = { list: '', frequency: 'weekly', days: '7' };

// onChanged: a schedule was saved or removed (the report above refreshes)
const CountSchedule = ({ branch, onChanged }) => {
  const [rows, setRows] = useState(null);
  const [lists, setLists] = useState([]);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    Promise.all([
      fetchSchedulesService(branch),
      fetchCountListsService(branch),
    ]).then(([s, l]) => {
      if (!live) return;
      if (s.error) setMessage({ error: true, text: s.error });
      setRows(s.data || []);
      setLists(l.data || []);
    });
    return () => {
      live = false;
    };
  }, [branch]);

  if (!rows) return <Spinner />;

  const done = (r, text) => {
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return false;
    }
    setRows(r.data || []);
    setMessage({ error: false, text });
    onChanged?.();
    return true;
  };
  const save = async () => {
    setBusy(true);
    setMessage(null);
    const r = await saveScheduleService({
      branch,
      list: form.list || null,
      frequency: form.frequency,
      ...(form.frequency === 'custom' ? { days: Number(form.days) } : {}),
    });
    if (done(r, 'Schedule saved.')) setForm(null);
  };
  const remove = async (s) => {
    setBusy(true);
    setMessage(null);
    done(await removeScheduleService(s._id), 'Schedule removed.');
  };
  const edit = (s) =>
    setForm({
      list: s.list?._id || '',
      frequency: s.frequency,
      days: String(s.days || 7),
    });
  const customOk =
    form?.frequency !== 'custom' ||
    (Number.isInteger(Number(form.days)) &&
      Number(form.days) >= 1 &&
      Number(form.days) <= 365);

  return (
    <div className="flex flex-col gap-2 text-sm">
      {rows.length === 0 ? (
        <p className="text-text-gray">
          No schedule yet. Add one to see when counts are due and overdue.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-gray-border rounded-md border border-gray-border">
          {rows.map((s) => (
            <li
              key={s._id}
              className="flex flex-wrap items-center justify-between gap-2 p-2"
            >
              <button
                type="button"
                onClick={() => edit(s)}
                className="min-w-0 flex-1 text-left"
                title="Change how often"
              >
                <span className="font-medium">{s.what}</span>{' '}
                <span className="text-text-gray">· {s.every}</span>
                <span className="block text-xs text-text-gray">
                  {scheduleNote(s)}
                </span>
              </button>
              <span className="flex items-center gap-2">
                <StateChip state={s.state} />
                <button
                  type="button"
                  onClick={() => remove(s)}
                  disabled={busy}
                  aria-label={`Remove the ${s.what} schedule`}
                  className="p-2 text-text-gray hover:text-error disabled:opacity-40"
                >
                  <FaTrashAlt />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      {form ? (
        <div className="flex flex-col gap-2 rounded-md border border-gray-border bg-gray-50 p-2">
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs text-text-gray">What is counted</span>
              <select
                value={form.list}
                onChange={(e) => setForm({ ...form, list: e.target.value })}
                className="h-9 rounded-md border border-gray-border px-2 bg-white"
              >
                <option value="">Full count (everything)</option>
                {lists.map((l) => (
                  <option key={l._id} value={l._id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs text-text-gray">How often</span>
              <select
                value={form.frequency}
                onChange={(e) =>
                  setForm({ ...form, frequency: e.target.value })
                }
                className="h-9 rounded-md border border-gray-border px-2 bg-white"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </label>
            {form.frequency === 'custom' && (
              <label className="flex flex-col gap-1">
                <span className="text-xs text-text-gray">Days</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={365}
                  value={form.days}
                  onChange={(e) => setForm({ ...form, days: e.target.value })}
                  className="h-9 w-20 rounded-md border border-gray-border px-2 bg-white"
                />
              </label>
            )}
          </div>
          <p className="text-xs text-text-gray">
            Saving a schedule for something already scheduled changes how often
            it is counted.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setForm(null)}
              className="h-9 px-4 rounded-md border border-gray-border"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              disabled={busy || !customOk}
              className="h-9 px-4 rounded-md bg-brand-blue text-white disabled:opacity-40"
            >
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setForm(EMPTY)}
          className="self-start h-9 px-3 rounded-md border border-gray-border flex items-center gap-2 text-brand-blue"
        >
          <FaPlus /> Add a schedule
        </button>
      )}
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
};

export default CountSchedule;
