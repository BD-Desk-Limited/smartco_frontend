'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { FaChevronLeft } from 'react-icons/fa';
import { commaNumberFormat } from '@/utilities/numbersUtils';
import {
  agreeCashPickupService,
  answerCashPickupService,
  fetchMyCashPickupsService,
  recordCashPickupService,
  withdrawCashPickupService,
} from '@/services/cashPickupServices';

/*
  Sales point > Cash: cash out of this till's drawer, signed by both sides.
    Hand over cash   lift cash from the drawer so it is not full (a pickup). A manager counts it
                     in their own app and confirms.
    Count my drawer  the cash-up at the end of the shift (or day): count everything in the drawer,
                     float included. You do not see what it should hold; the manager checks it.
  A manager can ask for cash or for a drawer count (they show here to answer), and when their
  count is different it shows here to agree to. A manager's spot-check (they counted the drawer
  during the day) shows here with how it came out.
*/
const POLL_MS = 30000;
const STATUS = {
  requested: { label: 'Asked for', tone: 'bg-amber-100 text-amber-800' },
  recorded: {
    label: 'Waiting for a manager',
    tone: 'bg-blue-100 text-blue-800',
  },
  disputed: { label: 'Counts differ', tone: 'bg-red-100 text-red-800' },
  confirmed: { label: 'Confirmed', tone: 'bg-green-100 text-green-800' },
  cancelled: { label: 'Cancelled', tone: 'bg-gray-200 text-gray-700' },
};
const KIND = {
  pickup: 'Cash pickup',
  cashup: 'Drawer count',
  spotcheck: 'Spot-check',
};
const show = (v) =>
  v === null || v === undefined ? '-' : commaNumberFormat(v);
const time = (d) =>
  d
    ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

const SalesPointCash = ({
  workBranch,
  setActiveMenuItem,
  mode,
  lightThemeStyle,
  darkThemeStyle,
}) => {
  const dark = mode !== 'light';
  const branch = workBranch?._id ? String(workBranch._id) : null;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ kind: null, amount: '', note: '' });
  // answering a request / withdrawing: { id, amount, note }
  const [answer, setAnswer] = useState(null);
  const [withdraw, setWithdraw] = useState(null);

  const load = useCallback(async () => {
    if (!branch) return;
    const r = await fetchMyCashPickupsService(branch);
    if (r.error) setError(r.error);
    else setData(r.data);
  }, [branch]);

  useEffect(() => {
    if (!branch) return undefined;
    let live = true;
    const check = () =>
      fetchMyCashPickupsService(branch).then((r) => {
        if (!live) return;
        if (r.error) setError(r.error);
        else setData(r.data);
      });
    check();
    const every = setInterval(check, POLL_MS);
    return () => {
      live = false;
      clearInterval(every);
    };
  }, [branch]);

  const run = async (work, after) => {
    setBusy(true);
    setError('');
    setMessage('');
    const r = await work();
    setBusy(false);
    if (r.error) return setError(r.error);
    setMessage(r.message || 'Done.');
    after?.();
    load();
  };

  const input = `h-10 rounded-md border px-2 text-sm ${dark ? 'bg-gray-800 border-gray-600 text-white' : 'bg-white border-gray-border text-text-black'}`;
  const button =
    'h-10 px-4 rounded-md bg-brand-green text-white text-sm font-semibold disabled:opacity-50';
  const ghost = 'h-10 px-3 rounded-md border border-gray-border text-sm';

  const pickups = data?.pickups || [];
  const toAnswer = pickups.filter((p) => p.can.record || p.can.agree);
  const others = pickups.filter((p) => !p.can.record && !p.can.agree);

  const row = (p) => (
    <li
      key={p._id}
      className={`rounded-lg border p-3 flex flex-col gap-2 ${dark ? 'border-gray-700' : 'border-gray-border'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          {KIND[p.kind]} {p.number}
          {p.shift ? (
            <span className="ml-2 text-xs opacity-70">{p.shift.name}</span>
          ) : null}
        </span>
        <span
          className={`text-xs px-2 py-0.5 rounded-full ${STATUS[p.status]?.tone}`}
        >
          {STATUS[p.status]?.label}
        </span>
      </div>
      <div className="text-sm flex flex-wrap gap-x-4 gap-y-1 opacity-90">
        {p.requested && (
          <span>
            {p.requested.by?.name}{' '}
            {p.kind === 'cashup' ? 'asked you to count your drawer' : 'asked'}{' '}
            at {time(p.requested.at)}
            {p.requested.amount ? ` for ${show(p.requested.amount)}` : ''}
            {p.requested.note ? `: ${p.requested.note}` : ''}
          </span>
        )}
        {p.recorded && (
          <span>
            You {p.kind === 'cashup' ? 'counted' : 'handed over'}{' '}
            <b>{show(p.recorded.amount)}</b> at {time(p.recorded.at)}
          </span>
        )}
        {p.received && p.status !== 'confirmed' && (
          <span>
            {p.received.by?.name} counted <b>{show(p.received.amount)}</b>
            {p.received.note ? `: ${p.received.note}` : ''}
          </span>
        )}
        {p.kind === 'spotcheck' && p.received && (
          <span>
            {p.received.by?.name} counted your drawer at {time(p.received.at)}:{' '}
            <b>{show(p.received.amount)}</b>
          </span>
        )}
        {p.status === 'confirmed' && p.kind !== 'spotcheck' && (
          <span>
            Confirmed at <b>{show(p.amount)}</b>
          </span>
        )}
        {p.drawer && (
          <span>
            {p.kind === 'spotcheck'
              ? 'Result'
              : `Drawer should have held ${show(p.drawer.expected)}`}
            :{' '}
            <b
              className={
                p.drawer.variance < 0
                  ? 'text-error'
                  : p.drawer.variance > 0
                    ? 'text-amber-600'
                    : ''
              }
            >
              {p.drawer.variance === 0
                ? 'exact'
                : p.drawer.variance < 0
                  ? `${show(-p.drawer.variance)} short`
                  : `${show(p.drawer.variance)} over`}
            </b>
          </span>
        )}
        {p.cancelled && <span>Cancelled: {p.cancelled.note}</span>}
      </div>

      {p.can.record &&
        (answer?.id === p._id ? (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () =>
                  answerCashPickupService(p._id, {
                    amount: Number(answer.amount),
                    note: answer.note,
                  }),
                () => setAnswer(null)
              );
            }}
          >
            {p.kind === 'cashup' && (
              <p className="w-full text-sm opacity-80">
                Count all the cash in your drawer, the float too, and record the
                total. A manager counts it again.
              </p>
            )}
            <input
              type="number"
              min="0"
              step="0.01"
              autoFocus
              value={answer.amount}
              onChange={(e) => setAnswer({ ...answer, amount: e.target.value })}
              placeholder={
                p.kind === 'cashup'
                  ? 'Cash in the drawer'
                  : 'Amount handed over'
              }
              aria-label={
                p.kind === 'cashup'
                  ? 'Cash in the drawer'
                  : 'Amount handed over'
              }
              className={`${input} w-44`}
            />
            <input
              value={answer.note}
              maxLength={300}
              onChange={(e) => setAnswer({ ...answer, note: e.target.value })}
              placeholder="Note (optional)"
              aria-label="Note"
              className={`${input} flex-1 min-w-[10rem]`}
            />
            <button
              type="submit"
              disabled={
                busy ||
                answer.amount === '' ||
                !(Number(answer.amount) > (p.kind === 'cashup' ? -1 : 0))
              }
              className={button}
            >
              Record
            </button>
            <button
              type="button"
              onClick={() => setAnswer(null)}
              className={ghost}
            >
              Not now
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() =>
              setAnswer({
                id: p._id,
                amount: p.requested?.amount ? String(p.requested.amount) : '',
                note: '',
              })
            }
            className={`${button} self-start`}
          >
            {p.kind === 'cashup'
              ? 'Count my drawer and record it'
              : 'Hand it over and record it'}
          </button>
        ))}

      {p.can.agree && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">
            Recount with the manager. If their count is right:
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => agreeCashPickupService(p._id))}
            className={button}
          >
            Agree to {show(p.received?.amount)}
          </button>
          <span className="text-xs opacity-70">
            If not, tell the manager: they settle it.
          </span>
        </div>
      )}

      {p.can.cancel &&
        (withdraw?.id === p._id ? (
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              run(
                () => withdrawCashPickupService(p._id, withdraw.note),
                () => setWithdraw(null)
              );
            }}
          >
            <input
              autoFocus
              value={withdraw.note}
              maxLength={300}
              onChange={(e) =>
                setWithdraw({ ...withdraw, note: e.target.value })
              }
              placeholder="Why? e.g. recorded by mistake"
              aria-label="Why it is withdrawn"
              className={`${input} flex-1 min-w-[12rem]`}
            />
            <button
              type="submit"
              disabled={busy || !withdraw.note.trim()}
              className={button}
            >
              Withdraw
            </button>
            <button
              type="button"
              onClick={() => setWithdraw(null)}
              className={ghost}
            >
              Keep it
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setWithdraw({ id: p._id, note: '' })}
            className="self-start text-xs underline opacity-80"
          >
            Withdraw
          </button>
        ))}
    </li>
  );

  return (
    <div
      className={`w-full max-w-3xl mx-auto p-4 flex flex-col gap-4 self-start ${dark ? darkThemeStyle : lightThemeStyle}`}
    >
      <button
        type="button"
        onClick={() => setActiveMenuItem('sales-items')}
        className="self-start flex items-center gap-2 text-sm underline"
      >
        <FaChevronLeft /> Back to sales
      </button>
      <div>
        <h1 className="text-lg font-semibold">Cash</h1>
        <p className="text-sm opacity-70">
          Hand cash over to a manager so the till does not get full, and count
          your drawer at the end of your shift. A manager counts it again in
          their own app and confirms it.
        </p>
      </div>

      {!branch && (
        <p className="text-sm text-error">Choose your branch first.</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {message && <p className="text-sm text-brand-green">{message}</p>}

      {toAnswer.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Waiting for you</h2>
          <ul className="flex flex-col gap-2">{toAnswer.map(row)}</ul>
        </section>
      )}

      {branch && (
        <section className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {[
              ['pickup', 'Hand over cash'],
              ['cashup', 'Count my drawer'],
            ].map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                aria-pressed={form.kind === kind}
                onClick={() =>
                  setForm({
                    kind: form.kind === kind ? null : kind,
                    amount: '',
                    note: '',
                  })
                }
                className={`h-10 px-4 rounded-md border-2 text-sm font-semibold ${form.kind === kind ? 'bg-brand-green text-white border-brand-green' : 'border-gray-border'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {form.kind && (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  () =>
                    recordCashPickupService({
                      branch,
                      kind: form.kind,
                      amount: Number(form.amount),
                      note: form.note,
                    }),
                  () => setForm({ kind: null, amount: '', note: '' })
                );
              }}
            >
              <p className="text-sm opacity-80">
                {form.kind === 'pickup'
                  ? 'Count the cash you are handing over, give it to the manager, and record the amount.'
                  : 'Count all the cash in your drawer, the float too, and record the total. A manager counts it again.'}
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  autoFocus
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder={
                    form.kind === 'pickup'
                      ? 'Amount handed over'
                      : 'Cash in the drawer'
                  }
                  aria-label="Amount"
                  className={`${input} w-48`}
                />
                <input
                  value={form.note}
                  maxLength={300}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="Note (optional)"
                  aria-label="Note"
                  className={`${input} flex-1 min-w-[10rem]`}
                />
                <button
                  type="submit"
                  disabled={
                    busy ||
                    form.amount === '' ||
                    Number(form.amount) < 0 ||
                    (form.kind === 'pickup' && !(Number(form.amount) > 0))
                  }
                  className={button}
                >
                  Record
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Today</h2>
        {data && !others.length ? (
          <p className="text-sm opacity-70">Nothing yet today.</p>
        ) : (
          <ul className="flex flex-col gap-2">{others.map(row)}</ul>
        )}
      </section>
    </div>
  );
};

export default SalesPointCash;
