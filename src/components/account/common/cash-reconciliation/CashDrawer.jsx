'use client';

import React from 'react';
import { FaTimes } from 'react-icons/fa';
import {
  fetchCashiersService,
  fetchDrawerNowService,
  requestCashPickupService,
  spotCheckService,
} from '@/services/cashPickupServices';
import { commaNumberFormat } from '@/utilities/numbersUtils';

/*
  The manager's cash drawer (Cash reconciliation > Pickups).
    DrawerSummary  every drawer on a day: money by payment type, split into sales, deposits on
                   scheduled orders and late money; the cash collected so far and what each drawer
                   should still hold. One cashier picked: just theirs, in full.
    CashDrawerModal  three things to do with a cashier's drawer: ask for cash, spot-check it, or
                   ask for a cash-up (the cashier counts it blind at the till; you confirm it).
*/
export const show = (v) =>
  v === null || v === undefined ? '-' : commaNumberFormat(v);
export const when = (d) =>
  d
    ? new Date(d).toLocaleString([], {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
export const varianceText = (v) =>
  v === 0 ? 'exact' : v < 0 ? `${show(-v)} short` : `${show(v)} over`;
export const varianceTone = (v) =>
  v < 0 ? 'text-red-600' : v > 0 ? 'text-amber-600' : 'text-brand-green';

const input =
  'h-9 rounded-md border border-gray-300 px-2 text-sm bg-white text-text-black';
const primary =
  'h-9 px-4 rounded-md bg-brand-green text-white text-sm font-semibold disabled:opacity-50';
const ghost =
  'h-9 px-3 rounded-md border border-gray-300 text-sm hover:bg-gray-50';

const KIND = { pickup: 'Pickup', cashup: 'Cash-up', spotcheck: 'Spot-check' };
const STATUS = {
  requested: 'asked for',
  recorded: 'to confirm',
  disputed: 'counts differ',
  confirmed: 'confirmed',
};

// what the cash in a drawer came from (all of it is in the drawer)
export const CashParts = ({ parts, className = '' }) => {
  if (!parts) return null;
  return (
    <ul className={`flex flex-col gap-0.5 ${className}`}>
      <li className="flex justify-between gap-3">
        <span>Cash from sales</span>
        <span>{show(parts.sale)}</span>
      </li>
      {parts.deposit > 0 && (
        <li className="flex justify-between gap-3">
          <span>
            Cash paid ahead on scheduled orders
            <span className="block text-xs text-text-gray">
              Deposits for orders not collected yet. The cash is in the drawer
              even though there is no sale yet.
            </span>
          </span>
          <span>{show(parts.deposit)}</span>
        </li>
      )}
      {parts.late > 0 && (
        <li className="flex justify-between gap-3">
          <span>
            Late cash
            <span className="block text-xs text-text-gray">
              Paid after its order had already moved on. It was taken, so it is
              in the drawer.
            </span>
          </span>
          <span>{show(parts.late)}</span>
        </li>
      )}
      <li className="flex justify-between gap-3 font-semibold border-t pt-0.5">
        <span>Cash taken</span>
        <span>{show(parts.total)}</span>
      </li>
    </ul>
  );
};

// money by payment type, split by what it was for
const MethodTable = ({ methods }) => {
  if (!methods?.length) {
    return <p className="text-text-gray">No money taken on this day.</p>;
  }
  const hasDeposit = methods.some((m) => m.deposit > 0);
  const hasLate = methods.some((m) => m.late > 0);
  const total = (f) => methods.reduce((s, m) => s + (m[f] || 0), 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-text-gray">
          <tr>
            <th className="p-1.5">Payment type</th>
            <th className="p-1.5 text-right">Sales</th>
            {hasDeposit && (
              <th className="p-1.5 text-right">Scheduled-order deposits</th>
            )}
            {hasLate && <th className="p-1.5 text-right">Late</th>}
            <th className="p-1.5 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {methods.map((m) => (
            <tr key={m.method} className="border-t">
              <td className="p-1.5">{m.label}</td>
              <td className="p-1.5 text-right">{show(m.sale)}</td>
              {hasDeposit && (
                <td className="p-1.5 text-right">{show(m.deposit)}</td>
              )}
              {hasLate && <td className="p-1.5 text-right">{show(m.late)}</td>}
              <td className="p-1.5 text-right font-semibold">
                {show(m.total)}
              </td>
            </tr>
          ))}
          <tr className="border-t font-semibold">
            <td className="p-1.5">All</td>
            <td className="p-1.5 text-right">{show(total('sale'))}</td>
            {hasDeposit && (
              <td className="p-1.5 text-right">{show(total('deposit'))}</td>
            )}
            {hasLate && (
              <td className="p-1.5 text-right">{show(total('late'))}</td>
            )}
            <td className="p-1.5 text-right">{show(total('total'))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

const Tile = ({ label, value, hint }) => (
  <div className="rounded-lg border bg-white p-2">
    <div className="text-xs text-text-gray">{label}</div>
    <div className="font-semibold">{value}</div>
    {hint && <div className="text-xs text-text-gray">{hint}</div>}
  </div>
);

// one cashier's day, in full
const PersonDrawer = ({ p, isToday, onOpen }) => (
  <div className="flex flex-col gap-3">
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <Tile label="Cash taken" value={show(p.cash.total)} />
      <Tile label="Picked up (confirmed)" value={show(p.picked)} />
      <Tile label="Cashed up (confirmed)" value={show(p.cashedUp)} />
      <Tile
        label={isToday ? 'Should be in the drawer now' : 'Left in the drawer'}
        value={show(p.drawer.shouldHold)}
        hint="plus the float"
      />
    </div>
    <div className="grid md:grid-cols-2 gap-3">
      <section className="rounded-lg border bg-white p-3 flex flex-col gap-2">
        <h3 className="font-semibold">By payment type</h3>
        <MethodTable methods={p.methods} />
      </section>
      <section className="rounded-lg border bg-white p-3 flex flex-col gap-2">
        <h3 className="font-semibold">
          The drawer {p.drawer.since ? 'since their last cash-up' : 'today'}
        </h3>
        <p className="text-xs text-text-gray">
          From {when(p.drawer.from)}
          {p.drawer.since ? ` (cash-up ${p.drawer.since.cashup})` : ''}.
        </p>
        <CashParts parts={p.drawer.cashParts} />
        <ul className="flex flex-col gap-0.5">
          <li className="flex justify-between gap-3">
            <span>Picked up and confirmed</span>
            <span>-{show(p.drawer.pickups)}</span>
          </li>
          {p.drawer.pending > 0 && (
            <li className="flex justify-between gap-3">
              <span>Handed over, not confirmed yet</span>
              <span>-{show(p.drawer.pending)}</span>
            </li>
          )}
          <li className="flex justify-between gap-3 font-semibold border-t pt-0.5">
            <span>Should be in the drawer</span>
            <span>{show(p.drawer.shouldHold)} + float</span>
          </li>
        </ul>
      </section>
    </div>
    <section className="rounded-lg border bg-white p-3 flex flex-col gap-2">
      <h3 className="font-semibold">Cash collected from them</h3>
      {!p.collections.length ? (
        <p className="text-text-gray">Nothing collected on this day.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {p.collections.map((c) => (
            <li key={c._id}>
              <button
                type="button"
                onClick={() => onOpen(c._id)}
                className="w-full py-1.5 flex flex-wrap justify-between gap-2 text-left hover:bg-gray-50"
              >
                <span>
                  <b>{c.number}</b> {KIND[c.kind]} · {when(c.at)}
                  {c.by ? ` · ${c.by.name}` : ''}
                </span>
                <span>
                  {c.kind === 'spotcheck' ? 'counted ' : ''}
                  {show(c.amount)}{' '}
                  <span className="text-xs text-text-gray">
                    ({STATUS[c.status]})
                  </span>
                  {c.variance !== null && (
                    <span className={`ml-2 ${varianceTone(c.variance)}`}>
                      {varianceText(c.variance)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  </div>
);

/*
  data: POST /drawer's answer. cashierId: one cashier (their day in full); none: the totals and a
  row per cashier.
*/
export const DrawerSummary = ({
  data,
  loading,
  cashierId,
  onPickCashier,
  onOpen,
}) => {
  if (!data) {
    return loading ? <p className="text-sm text-text-gray">Loading…</p> : null;
  }
  const picked = cashierId
    ? data.people.filter((p) => p.cashier._id === cashierId)
    : null;

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold text-base">
          {picked
            ? `${picked[0]?.cashier.name || 'Cashier'}'s drawer`
            : 'Drawers'}{' '}
          on {data.day}
        </h2>
        <span className="text-xs text-text-gray">
          Money counts for the person who took it at the till. Refunds are given
          by managers, not from a drawer.
        </span>
      </div>

      {picked &&
        (picked.length ? (
          picked.map((p) => (
            <div key={p.branch._id} className="flex flex-col gap-1">
              {picked.length > 1 && (
                <h3 className="font-semibold">{p.branch.name}</h3>
              )}
              <PersonDrawer p={p} isToday={data.isToday} onOpen={onOpen} />
            </div>
          ))
        ) : (
          <p className="text-text-gray">
            This cashier took no money and handed nothing over on this day.
          </p>
        ))}

      {!picked && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <Tile label="Cash taken" value={show(data.totals.cash.total)} />
            <Tile
              label="Collected (confirmed)"
              value={show(data.totals.picked + data.totals.cashedUp)}
              hint={`${show(data.totals.picked)} picked up, ${show(data.totals.cashedUp)} cashed up`}
            />
            <Tile
              label="Handed over, to confirm"
              value={show(data.totals.pending)}
            />
            <Tile
              label={
                data.isToday
                  ? 'Should be in the drawers now'
                  : 'Left in drawers'
              }
              value={show(data.totals.shouldHold)}
              hint="plus their floats"
            />
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            <section className="rounded-lg border bg-white p-3 flex flex-col gap-2">
              <h3 className="font-semibold">By payment type</h3>
              <MethodTable methods={data.totals.methods} />
            </section>
            <section className="rounded-lg border bg-white p-3 flex flex-col gap-2">
              <h3 className="font-semibold">Cash, by what it was for</h3>
              <CashParts parts={data.totals.cash} />
            </section>
          </div>
          <section className="rounded-lg border bg-white overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-text-gray">
                <tr>
                  <th className="p-2 sticky left-0 bg-gray-50">Cashier</th>
                  <th className="p-2">Branch</th>
                  <th className="p-2 text-right">All money</th>
                  <th className="p-2 text-right">Cash</th>
                  <th className="p-2 text-right">of it, deposits</th>
                  <th className="p-2 text-right">Collected</th>
                  <th className="p-2 text-right">To confirm</th>
                  <th className="p-2 text-right">In the drawer (+ float)</th>
                </tr>
              </thead>
              <tbody>
                {!data.people.length && (
                  <tr>
                    <td colSpan={8} className="p-3 text-center text-text-gray">
                      No money taken on this day.
                    </td>
                  </tr>
                )}
                {data.people.map((p) => (
                  <tr
                    key={`${p.branch._id}-${p.cashier._id}`}
                    onClick={() => onPickCashier(p.cashier._id)}
                    className="border-t cursor-pointer hover:bg-gray-50"
                  >
                    <td className="p-2 font-semibold sticky left-0 bg-white">
                      {p.cashier.name}
                      {p.onShift && (
                        <span className="block text-xs font-normal text-text-gray">
                          on a shift
                        </span>
                      )}
                    </td>
                    <td className="p-2">{p.branch.name}</td>
                    <td className="p-2 text-right">
                      {show(p.methods.reduce((s, m) => s + m.total, 0))}
                    </td>
                    <td className="p-2 text-right">{show(p.cash.total)}</td>
                    <td className="p-2 text-right">
                      {p.cash.deposit ? show(p.cash.deposit) : '-'}
                    </td>
                    <td className="p-2 text-right">
                      {show(p.picked + p.cashedUp)}
                    </td>
                    <td className="p-2 text-right">
                      {p.pending ? show(p.pending) : '-'}
                    </td>
                    <td className="p-2 text-right font-semibold">
                      {show(p.drawer.shouldHold)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          {data.people.length > 0 && (
            <p className="text-xs text-text-gray">
              Pick a cashier (above, or a row) to see their day in full.
            </p>
          )}
        </>
      )}
    </div>
  );
};

// a branch and one of its cashiers
const usePeople = (branch) => {
  const [people, setPeople] = React.useState({ branch: null, list: [] });
  const [error, setError] = React.useState('');
  React.useEffect(() => {
    if (!branch) return undefined;
    let live = true;
    fetchCashiersService(branch).then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else setPeople({ branch, list: r.data || [] });
    });
    return () => {
      live = false;
    };
  }, [branch]);
  return [people.branch === branch ? people.list : [], error];
};

const DO = {
  ask: {
    title: 'Ask for cash',
    text: 'The cashier hands cash over and records it on their till; then you count it and confirm.',
  },
  spot: {
    title: 'Spot-check',
    text: 'Count their drawer now, in front of them, and check it against what it should hold. No cash moves.',
  },
  cashup: {
    title: 'Cash-up',
    text: 'Ask the cashier to count their drawer at the till without seeing what it should hold. You then count it and confirm.',
  },
};

export const CashDrawerModal = ({
  branches,
  presetBranch,
  presetCashier,
  onClose,
  onDone,
}) => {
  const [what, setWhat] = React.useState(null); // ask | spot | cashup
  const [branch, setBranch] = React.useState(
    presetBranch || branches[0]?._id || ''
  );
  const [form, setForm] = React.useState({
    cashier: presetCashier || '',
    amount: '',
    float: '',
    note: '',
  });
  const [people, peopleError] = usePeople(branch);
  const [now, setNow] = React.useState({ key: null, data: null });
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  // spot-check: what the drawer should hold right now
  const nowKey =
    what === 'spot' && form.cashier ? `${branch}|${form.cashier}` : null;
  React.useEffect(() => {
    if (!nowKey) return undefined;
    let live = true;
    const [b, c] = nowKey.split('|');
    fetchDrawerNowService(b, c).then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else setNow({ key: nowKey, data: r.data });
    });
    return () => {
      live = false;
    };
  }, [nowKey]);
  const drawer = now.key === nowKey ? now.data : null;
  const expected = drawer
    ? Math.round((drawer.shouldHold + (Number(form.float) || 0)) * 100) / 100
    : null;
  const variance =
    expected !== null && form.amount !== ''
      ? Math.round((Number(form.amount) - expected) * 100) / 100
      : null;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r =
      what === 'spot'
        ? await spotCheckService({
            branch,
            cashier: form.cashier,
            amount: Number(form.amount),
            float: Number(form.float) || 0,
            note: form.note,
          })
        : await requestCashPickupService({
            branch,
            cashier: form.cashier,
            kind: what === 'cashup' ? 'cashup' : 'pickup',
            amount:
              what === 'ask' && form.amount !== ''
                ? Number(form.amount)
                : undefined,
            note: form.note,
          });
    setBusy(false);
    if (r.error) return setError(r.error);
    onDone(r.message);
  };

  const needsNote = what === 'spot' && variance !== null && variance !== 0;
  const ready =
    form.cashier &&
    (what !== 'spot' || (form.amount !== '' && Number(form.amount) >= 0)) &&
    (!needsNote || form.note.trim());

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 z-[80] flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cash drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 flex flex-col gap-3 text-sm text-text-black"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-bold text-base">
            {what ? DO[what].title : 'Cash drawer'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-full hover:bg-gray-100"
          >
            <FaTimes />
          </button>
        </div>

        {!what && (
          <div className="flex flex-col gap-2">
            {Object.entries(DO).map(([key, d]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setWhat(key);
                  setError('');
                }}
                className="rounded-lg border p-3 text-left hover:border-brand-green hover:bg-green-50"
              >
                <span className="font-semibold block">{d.title}</span>
                <span className="text-text-gray">{d.text}</span>
              </button>
            ))}
          </div>
        )}

        {what && (
          <form onSubmit={submit} className="flex flex-col gap-3">
            <p className="text-text-gray">{DO[what].text}</p>
            {branches.length > 1 && (
              <label className="flex flex-col text-xs text-text-gray">
                Branch
                <select
                  value={branch}
                  onChange={(e) => {
                    setBranch(e.target.value);
                    setForm({ ...form, cashier: '' });
                  }}
                  className={input}
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="flex flex-col text-xs text-text-gray">
              Cashier
              <select
                value={form.cashier}
                onChange={(e) => setForm({ ...form, cashier: e.target.value })}
                className={input}
              >
                <option value="">Choose…</option>
                {people.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                    {c.shift ? ` (on ${c.shift})` : ''}
                  </option>
                ))}
              </select>
            </label>

            {what === 'ask' && (
              <label className="flex flex-col text-xs text-text-gray">
                How much (optional)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  className={input}
                />
              </label>
            )}

            {what === 'spot' && form.cashier && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-2 flex flex-col gap-1">
                {!drawer ? (
                  <span className="text-text-gray">Loading the drawer…</span>
                ) : (
                  <>
                    <span className="text-xs text-text-gray">
                      Since {when(drawer.from)}
                      {drawer.since
                        ? ` (their cash-up ${drawer.since.cashup})`
                        : ''}
                    </span>
                    <CashParts parts={drawer.cashParts} />
                    <div className="flex justify-between gap-3">
                      <span>Picked up and confirmed</span>
                      <span>-{show(drawer.pickups)}</span>
                    </div>
                    {drawer.pending > 0 && (
                      <div className="flex justify-between gap-3">
                        <span>
                          Handed over, not confirmed yet (
                          {drawer.open.join(', ')})
                        </span>
                        <span>-{show(drawer.pending)}</span>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {what === 'spot' && (
              <div className="flex flex-wrap gap-2">
                <label className="flex flex-col text-xs text-text-gray">
                  Float
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.float}
                    onChange={(e) =>
                      setForm({ ...form, float: e.target.value })
                    }
                    className={`${input} w-32`}
                  />
                </label>
                <label className="flex flex-col text-xs text-text-gray">
                  You counted
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    className={`${input} w-40`}
                  />
                </label>
              </div>
            )}
            {what === 'spot' && expected !== null && (
              <p>
                The drawer should hold <b>{show(expected)}</b>
                {variance !== null && (
                  <>
                    {' '}
                    ·{' '}
                    <b className={varianceTone(variance)}>
                      {varianceText(variance)}
                    </b>
                  </>
                )}
              </p>
            )}

            <input
              value={form.note}
              maxLength={300}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder={
                needsNote
                  ? 'What you found'
                  : what === 'ask'
                    ? 'Note (optional), e.g. leave 10,000 in the drawer'
                    : 'Note (optional)'
              }
              aria-label="Note"
              className={input}
            />
            {(error || peopleError) && (
              <p role="alert" className="text-red-600">
                {error || peopleError}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy || !ready}
                className={primary}
              >
                {what === 'spot'
                  ? 'Record the spot-check'
                  : what === 'cashup'
                    ? 'Ask for the cash-up'
                    : 'Ask'}
              </button>
              <button
                type="button"
                onClick={() => setWhat(null)}
                className={ghost}
              >
                Back
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
