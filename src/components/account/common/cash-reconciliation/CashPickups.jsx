'use client';

import React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { FaTimes } from 'react-icons/fa';
import {
  cancelCashPickupService,
  confirmCashPickupService,
  fetchCashPickupService,
  fetchDrawersService,
  listCashPickupsService,
  settleCashPickupService,
} from '@/services/cashPickupServices';
import { ymd } from './cashRecHelpers';
import {
  CashDrawerModal,
  CashParts,
  DrawerSummary,
  show,
  varianceText,
  varianceTone,
  when,
} from './CashDrawer';

/*
  Cash pickups and cash-ups, the manager side (branch managers; admins with Finance_Management).
  Cashiers record cash handed over and their drawer counts at the till; here a manager counts it
  again and confirms (their signature), settles a count that differs. The Cash drawer button asks a
  cashier for cash, spot-checks a drawer or asks for a cash-up; the drawer summary (one day) shows
  each drawer's money by payment type and what it should still hold.
  ?pickup=<id> (a notification's link) opens that one.
*/
const STATUS = {
  requested: { label: 'Asked for', tone: 'bg-amber-100 text-amber-800' },
  recorded: { label: 'To confirm', tone: 'bg-blue-100 text-blue-800' },
  disputed: { label: 'Counts differ', tone: 'bg-red-100 text-red-800' },
  confirmed: { label: 'Confirmed', tone: 'bg-green-100 text-green-800' },
  cancelled: { label: 'Cancelled', tone: 'bg-gray-200 text-gray-700' },
};
const KIND = { pickup: 'Pickup', cashup: 'Cash-up', spotcheck: 'Spot-check' };
const ACTION = {
  requested: 'asked for it',
  recorded: 'recorded it',
  confirmed: 'confirmed it',
  disputed: 'counted differently',
  agreed: 'agreed to the count',
  settled: 'settled it',
  cancelled: 'cancelled it',
  spotchecked: 'spot-checked the drawer',
};

const input =
  'h-9 rounded-md border border-gray-300 px-2 text-sm bg-white text-text-black';
const primary =
  'h-9 px-4 rounded-md bg-brand-green text-white text-sm font-semibold disabled:opacity-50';
const ghost =
  'h-9 px-3 rounded-md border border-gray-300 text-sm hover:bg-gray-50';

// one pickup: what each side recorded, and what this person can do with it
const PickupDetail = ({ id, onClose, onChanged }) => {
  const [p, setP] = React.useState(null);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [form, setForm] = React.useState({ amount: '', float: '', note: '' });
  const [mode, setMode] = React.useState(null); // confirm | settle | cancel

  React.useEffect(() => {
    let live = true;
    fetchCashPickupService(id).then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else setP(r.data);
    });
    return () => {
      live = false;
    };
  }, [id]);

  const run = async (work) => {
    setBusy(true);
    setError('');
    const r = await work();
    setBusy(false);
    if (r.error) return setError(r.error);
    const again = await fetchCashPickupService(id);
    if (!again.error) setP(again.data);
    setMode(null);
    setForm({ amount: '', float: '', note: '' });
    onChanged();
  };

  const cashup = p?.kind === 'cashup';
  const differs =
    mode === 'confirm' &&
    form.amount !== '' &&
    p?.recorded &&
    Math.abs(Number(form.amount) - p.recorded.amount) >= 0.005;
  // a cash-up being checked: what the drawer should hold with the float entered
  const expectedNow = p?.preview
    ? p.preview.cashTaken - p.preview.pickups + (Number(form.float) || 0)
    : null;

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 z-[80] flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cash pickup"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl bg-white p-4 flex flex-col gap-3 text-sm text-text-black"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-base">
              {p ? `${KIND[p.kind]} ${p.number}` : 'Cash pickup'}
            </h2>
            {p && (
              <p className="text-text-gray">
                {p.cashier?.name} · {p.branch?.name}
                {p.shift ? ` · ${p.shift.name} (${p.shift.number})` : ''} ·{' '}
                {p.businessDay}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-full hover:bg-gray-100"
          >
            <FaTimes />
          </button>
        </div>

        {error && (
          <p role="alert" className="text-red-600">
            {error}
          </p>
        )}
        {!p && !error && <p className="text-text-gray">Loading…</p>}

        {p && (
          <>
            <span
              className={`self-start text-xs px-2 py-0.5 rounded-full ${STATUS[p.status].tone}`}
            >
              {STATUS[p.status].label}
            </span>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
              {p.requested && (
                <>
                  <dt className="text-text-gray">Asked for</dt>
                  <dd>
                    {p.requested.amount ? show(p.requested.amount) : 'Any'} by{' '}
                    {p.requested.by?.name}
                  </dd>
                </>
              )}
              {p.recorded && (
                <>
                  <dt className="text-text-gray">
                    Cashier {cashup ? 'counted' : 'handed over'}
                  </dt>
                  <dd className="font-semibold">{show(p.recorded.amount)}</dd>
                </>
              )}
              {p.received && (
                <>
                  <dt className="text-text-gray">
                    {p.received.by?.name} counted
                  </dt>
                  <dd className="font-semibold">{show(p.received.amount)}</dd>
                </>
              )}
              {p.status === 'confirmed' && (
                <>
                  <dt className="text-text-gray">Confirmed amount</dt>
                  <dd className="font-semibold">{show(p.amount)}</dd>
                </>
              )}
            </dl>

            {p.drawer && (
              <div className="rounded-lg border p-2 grid grid-cols-2 gap-x-3 gap-y-1">
                <span className="text-text-gray">Float</span>
                <span>{show(p.drawer.float)}</span>
                <span className="text-text-gray">Cash taken</span>
                <span>{show(p.drawer.cashTaken)}</span>
                <span className="text-text-gray">
                  {p.kind === 'spotcheck' ? 'Handed over' : 'Picked up'}
                </span>
                <span>-{show(p.drawer.pickups)}</span>
                <span className="text-text-gray">Should have held</span>
                <span className="font-semibold">{show(p.drawer.expected)}</span>
                <span className="text-text-gray">Result</span>
                <span
                  className={`font-semibold ${varianceTone(p.drawer.variance)}`}
                >
                  {varianceText(p.drawer.variance)}
                </span>
                <span className="col-span-2 text-xs text-text-gray">
                  Cash taken by the cashier from {when(p.drawer.from)} to{' '}
                  {when(p.drawer.to)}.
                </span>
              </div>
            )}

            {p.preview && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-2 flex flex-col gap-1">
                <span className="text-xs text-text-gray">
                  {p.cashier?.name}&apos;s drawer since {when(p.preview.from)}
                  {p.preview.since
                    ? ` (their cash-up ${p.preview.since.cashup})`
                    : ''}
                  .
                </span>
                <CashParts parts={p.preview.cashParts} />
                <span className="font-semibold mt-1">
                  Collected before this cash-up
                </span>
                {!p.preview.collected?.length ? (
                  <span className="text-text-gray">Nothing.</span>
                ) : (
                  <ul className="flex flex-col gap-0.5">
                    {p.preview.collected.map((c) => (
                      <li key={c._id} className="flex justify-between gap-3">
                        <span>
                          {c.number} · {when(c.at)}
                          {c.status !== 'confirmed' ? ' (not confirmed)' : ''}
                        </span>
                        <span>-{show(c.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex justify-between gap-3 font-semibold border-t pt-0.5">
                  <span>Expected now</span>
                  <span>
                    {show(
                      Math.round(
                        (p.preview.cashTaken - p.preview.pickups) * 100
                      ) / 100
                    )}{' '}
                    + float
                  </span>
                </div>
                {p.preview.openPickups?.length > 0 && (
                  <span className="text-red-600">
                    Confirm or settle their pickups first:{' '}
                    {p.preview.openPickups.join(', ')}.
                  </span>
                )}
              </div>
            )}

            <ol className="flex flex-col gap-1 border-t pt-2">
              {p.trail.map((t, i) => (
                <li key={i} className="text-xs text-text-gray">
                  {when(t.at)} · <b>{t.by?.name}</b> {ACTION[t.action]}
                  {t.amount !== null ? ` (${show(t.amount)})` : ''}
                  {t.note ? `: ${t.note}` : ''}
                </li>
              ))}
            </ol>

            {!mode && (
              <div className="flex flex-wrap gap-2">
                {p.can.confirm && (
                  <button
                    type="button"
                    onClick={() => setMode('confirm')}
                    className={primary}
                  >
                    Count and confirm
                  </button>
                )}
                {p.can.settle && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('settle');
                      setForm({
                        amount: String(p.received?.amount ?? ''),
                        float: '',
                        note: '',
                      });
                    }}
                    className={primary}
                  >
                    Settle it
                  </button>
                )}
                {p.can.cancel && (
                  <button
                    type="button"
                    onClick={() => setMode('cancel')}
                    className={ghost}
                  >
                    Cancel it
                  </button>
                )}
              </div>
            )}

            {mode && (
              <form
                className="flex flex-col gap-2 border-t pt-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (mode === 'confirm') {
                    run(() =>
                      confirmCashPickupService(p._id, {
                        amount: Number(form.amount),
                        ...(cashup ? { float: Number(form.float) || 0 } : {}),
                        note: form.note,
                      })
                    );
                  } else if (mode === 'settle') {
                    run(() =>
                      settleCashPickupService(p._id, {
                        amount: Number(form.amount),
                        note: form.note,
                      })
                    );
                  } else {
                    run(() => cancelCashPickupService(p._id, form.note));
                  }
                }}
              >
                {mode === 'confirm' && (
                  <p className="text-text-gray">
                    Count the cash yourself and enter what you counted.
                    {cashup
                      ? ' Enter the float the drawer started with too.'
                      : ''}
                  </p>
                )}
                {mode === 'settle' && (
                  <p className="text-text-gray">
                    The amount that stands, and how it was settled.
                  </p>
                )}
                {mode !== 'cancel' && (
                  <div className="flex flex-wrap gap-2">
                    <label className="flex flex-col text-xs text-text-gray">
                      {mode === 'confirm' ? 'You counted' : 'Amount'}
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        autoFocus
                        value={form.amount}
                        onChange={(e) =>
                          setForm({ ...form, amount: e.target.value })
                        }
                        className={`${input} w-40`}
                      />
                    </label>
                    {mode === 'confirm' && cashup && (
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
                    )}
                  </div>
                )}
                {mode === 'confirm' && cashup && expectedNow !== null && (
                  <p>
                    The drawer should hold <b>{show(expectedNow)}</b>
                    {form.amount !== '' && (
                      <>
                        {' '}
                        ·{' '}
                        <b
                          className={varianceTone(
                            Number(form.amount) - expectedNow
                          )}
                        >
                          {varianceText(
                            Math.round(
                              (Number(form.amount) - expectedNow) * 100
                            ) / 100
                          )}
                        </b>
                      </>
                    )}
                  </p>
                )}
                {differs && (
                  <p className="text-amber-700">
                    Your count is different from the cashier&apos;s (
                    {show(p.recorded.amount)}): write what you found. They are
                    asked to agree, or you settle it.
                  </p>
                )}
                <input
                  value={form.note}
                  maxLength={300}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder={
                    mode === 'cancel'
                      ? 'Why it is cancelled'
                      : mode === 'settle'
                        ? 'How it was settled'
                        : differs
                          ? 'What you found'
                          : 'Note (optional)'
                  }
                  aria-label="Note"
                  className={input}
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={
                      busy ||
                      (mode !== 'cancel' && form.amount === '') ||
                      ((mode === 'cancel' || mode === 'settle' || differs) &&
                        !form.note.trim())
                    }
                    className={primary}
                  >
                    {mode === 'confirm'
                      ? 'Confirm'
                      : mode === 'settle'
                        ? 'Settle'
                        : 'Cancel it'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode(null)}
                    className={ghost}
                  >
                    Back
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const FILTERS = ['all', 'recorded', 'disputed', 'requested', 'confirmed'];

const CashPickups = () => {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const linkedId = params.get('pickup');

  const [dates, setDates] = React.useState({ from: ymd(), to: ymd() });
  const [branchId, setBranchId] = React.useState('');
  const [cashierId, setCashierId] = React.useState('');
  const [status, setStatus] = React.useState('all');
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [picked, setPicked] = React.useState(null);
  const open = picked || linkedId; // a notification's link opens its pickup
  const [asking, setAsking] = React.useState(false);
  // the drawer summary: one day only (from = to)
  const [drawers, setDrawers] = React.useState(null);
  const oneDay = dates.from && dates.from === dates.to;

  const load = React.useCallback(async () => {
    if (!dates.from || !dates.to || dates.from > dates.to) return;
    setLoading(true);
    const branchIds = branchId ? [branchId] : [];
    const [r, d] = await Promise.all([
      listCashPickupsService({
        ...dates,
        branchIds,
        ...(cashierId ? { cashier: cashierId } : {}),
      }),
      dates.from === dates.to
        ? fetchDrawersService({ branchIds, day: dates.to })
        : Promise.resolve(null),
    ]);
    setLoading(false);
    setDrawers(d && !d.error ? d.data : null);
    if (r.error) return setError(r.error);
    setError(d?.error || '');
    setData(r.data);
  }, [dates, branchId, cashierId]);

  React.useEffect(() => {
    load();
  }, [load]);

  const close = () => {
    setPicked(null);
    if (linkedId) {
      const next = new URLSearchParams(params.toString());
      next.delete('pickup');
      router.replace(`${pathname}?${next.toString()}`);
    }
  };

  const rows = (data?.pickups || []).filter(
    (p) => status === 'all' || p.status === status
  );
  const count = (s) =>
    s === 'all'
      ? data?.pickups?.length || 0
      : (data?.pickups || []).filter((p) => p.status === s).length;
  const t = data?.totals;
  // the cashier filter: everyone with cash in view, and everyone who took money that day
  const cashierChoices = [
    ...new Map(
      [
        ...(data?.cashiers || []),
        ...(drawers?.people || []).map((p) => ({
          _id: p.cashier._id,
          name: p.cashier.name,
        })),
      ].map((c) => [c._id, c])
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const drawerBranches = branchId
    ? (data?.branches || []).filter((b) => b._id === branchId)
    : data?.branches || [];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-text-gray">
        Cash lifted from the tills during the day, spot-checks, and each
        cashier&apos;s drawer count at the end of their shift. The cashier
        records it at the till; you count it again and confirm. Pickups move
        cash from the drawer to you: they do not change what the branch banks.
        Use Cash drawer to ask for cash, spot-check a drawer or ask for a
        cash-up.
      </p>

      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex flex-col">
          <span className="text-xs text-text-gray">From</span>
          <input
            type="date"
            value={dates.from}
            max={dates.to || undefined}
            onChange={(e) => setDates((d) => ({ ...d, from: e.target.value }))}
            className="p-1 rounded-md border border-gray-300"
          />
        </label>
        <label className="flex flex-col">
          <span className="text-xs text-text-gray">To</span>
          <input
            type="date"
            value={dates.to}
            min={dates.from || undefined}
            max={ymd()}
            onChange={(e) => setDates((d) => ({ ...d, to: e.target.value }))}
            className="p-1 rounded-md border border-gray-300"
          />
        </label>
        <label className="flex flex-col">
          <span className="text-xs text-text-gray">Branch</span>
          <select
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
            className="p-1 rounded-md border border-gray-300 min-w-[10rem]"
          >
            <option value="">All</option>
            {(data?.branches || []).map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col">
          <span className="text-xs text-text-gray">Cashier</span>
          <select
            value={cashierId}
            onChange={(e) => setCashierId(e.target.value)}
            className="p-1 rounded-md border border-gray-300 min-w-[10rem]"
          >
            <option value="">All cashiers</option>
            {/* everyone with cash in view; the one chosen stays listed */}
            {cashierChoices.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setAsking(true)}
          disabled={!data?.branches?.length}
          className={`${primary} ml-auto`}
        >
          Cash drawer
        </button>
      </div>

      {oneDay ? (
        <DrawerSummary
          data={drawers}
          loading={loading}
          cashierId={cashierId}
          onPickCashier={setCashierId}
          onOpen={setPicked}
        />
      ) : (
        <p className="text-sm text-text-gray">
          Pick a single day to see each drawer&apos;s money by payment type.
        </p>
      )}

      {t && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-sm">
          {[
            ['Picked up', show(t.picked)],
            ['Drawers counted', show(t.cashedUp)],
            [
              'Drawer result',
              <span key="v" className={varianceTone(t.variance)}>
                {varianceText(t.variance)}
              </span>,
            ],
            ['To confirm', t.waiting],
            ['Counts differ', t.disputed],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border bg-white p-2">
              <div className="text-xs text-text-gray">{label}</div>
              <div className="font-semibold">{value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
        {FILTERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatus(s)}
            aria-pressed={status === s}
            className={`px-3 py-1 rounded-full text-sm border ${status === s ? 'bg-brand-green text-white border-brand-green' : 'border-gray-300 hover:bg-gray-50'}`}
          >
            {s === 'all' ? 'All' : STATUS[s].label} ({count(s)})
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && <p className="text-sm text-brand-green">{message}</p>}

      <div className="max-h-[65vh] overflow-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 text-left text-xs text-text-gray">
            <tr>
              <th className="p-2">Number</th>
              <th className="p-2">Day</th>
              <th className="p-2">Branch</th>
              <th className="p-2">Cashier</th>
              <th className="p-2">Kind</th>
              <th className="p-2 text-right">Cashier</th>
              <th className="p-2 text-right">Confirmed</th>
              <th className="p-2">Drawer</th>
              <th className="p-2">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data && (
              <tr>
                <td colSpan={9} className="p-4 text-center text-text-gray">
                  Loading…
                </td>
              </tr>
            )}
            {data && !rows.length && (
              <tr>
                <td colSpan={9} className="p-4 text-center text-text-gray">
                  Nothing for these dates.
                </td>
              </tr>
            )}
            {rows.map((p) => (
              <tr
                key={p._id}
                onClick={() => setPicked(p._id)}
                className="border-t cursor-pointer hover:bg-gray-50"
              >
                <td className="p-2 font-semibold">{p.number}</td>
                <td className="p-2">{p.businessDay}</td>
                <td className="p-2">{p.branch?.name}</td>
                <td className="p-2">
                  {p.cashier?.name}
                  {p.shift && (
                    <span className="block text-xs text-text-gray">
                      {p.shift.name}
                    </span>
                  )}
                </td>
                <td className="p-2">{KIND[p.kind]}</td>
                <td className="p-2 text-right">
                  {show(p.recorded?.amount ?? p.requested?.amount)}
                </td>
                <td className="p-2 text-right">{show(p.amount)}</td>
                <td className="p-2">
                  {p.drawer ? (
                    <span className={varianceTone(p.drawer.variance)}>
                      {varianceText(p.drawer.variance)}
                    </span>
                  ) : (
                    ''
                  )}
                </td>
                <td className="p-2">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${STATUS[p.status].tone}`}
                  >
                    {STATUS[p.status].label}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <PickupDetail key={open} id={open} onClose={close} onChanged={load} />
      )}
      {asking && (
        <CashDrawerModal
          branches={drawerBranches}
          presetBranch={
            cashierId
              ? drawers?.people.find((p) => p.cashier._id === cashierId)?.branch
                  ._id
              : undefined
          }
          presetCashier={cashierId || undefined}
          onClose={() => setAsking(false)}
          onDone={(m) => {
            setAsking(false);
            setMessage(m || 'Asked.');
            load();
          }}
        />
      )}
    </div>
  );
};

export default CashPickups;
