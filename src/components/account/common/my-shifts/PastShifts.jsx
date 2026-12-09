'use client';
import React, { useEffect, useState } from 'react';
import {
  FaChevronDown,
  FaChevronUp,
  FaExclamationTriangle,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import {
  fetchShiftsService,
  fetchShiftSummaryService,
} from '@/services/shiftServices';
import ShiftIssues from '@/components/account/common/shift-issues/ShiftIssues';
import ShiftOpening from '@/components/account/common/shift-count/ShiftOpening';
import { CountTable } from '@/components/account/common/shift-count/ShiftCountReview';
import ShiftRecords from '@/components/account/common/shift-count/ShiftRecords';
import {
  formatMoney,
  ymd,
} from '@/components/account/admin/reports/reportFormat';

/*
  Past shifts (My shifts): closed shifts at a branch, by the date they opened. Each opens into
  everything that happened on it: who was on it, sales (by seller), stock issues and returns (the
  full list, with their conversations), waste and production recorded on it, and its timeline
  (opened, people added / taken off, sales ended / opened, closed, with "Stock was not counted at
  closing" when it closed without a count). Always works, even without the plan.
    focus / focusIssue: a shift (and stock issue) to open, from a notification
*/
const field =
  'h-9 rounded-md border border-gray-border px-2 text-sm bg-white text-text-black';
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
const daysAgo = (n) => ymd(new Date(Date.now() - n * 864e5));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const statusText = (counts = {}) =>
  Object.entries(counts)
    .map(([k, n]) => `${n} ${k}`)
    .join(' · ') || 'none';

const Figure = ({ label, value, hint }) => (
  <div className="rounded-lg bg-[#f5f6f8] px-3 py-2">
    <p className="text-xs text-text-gray">{label}</p>
    <p className="text-base font-semibold">{value}</p>
    {hint && <p className="text-[11px] text-text-gray">{hint}</p>}
  </div>
);

const PastShiftDetail = ({ id, focusIssue }) => {
  const [data, setData] = useState({ id: null, value: null, error: null });
  const [showIssues, setShowIssues] = useState(Boolean(focusIssue));
  const [showOpening, setShowOpening] = useState(false);
  useEffect(() => {
    let live = true;
    fetchShiftSummaryService(id).then((r) => {
      if (live) setData({ id, value: r.data || null, error: r.error || null });
    });
    return () => {
      live = false;
    };
  }, [id]);
  if (data.id !== id) return <Spinner />;
  if (data.error) return <p className="text-sm text-error">{data.error}</p>;
  const { shift, sales, issues, waste, production, trail, currency, closing } =
    data.value;
  const money = (v) => formatMoney(v, currency);

  return (
    <div className="flex flex-col gap-3 pt-2">
      {shift.closing && !shift.closing.counted && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 text-sm">
          <FaExclamationTriangle className="shrink-0" />
          {shift.closing.note || 'Stock was not counted at closing.'}
        </p>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        <Figure
          label="Sales"
          value={money(sales.total)}
          hint={plural(sales.count, 'sale')}
        />
        <Figure
          label="Stock issued"
          value={issues.out}
          hint={issues.rejected ? `${issues.rejected} rejected` : undefined}
        />
        <Figure label="Returned to store" value={issues.back} />
        <Figure
          label="Disputes"
          value={issues.disputed}
          hint={`Waste: ${statusText(waste)} · Production: ${statusText(production)}`}
        />
      </div>

      <section className="flex flex-col gap-1">
        <h3 className="font-semibold text-sm">Who was on it</h3>
        <ul className="flex flex-wrap gap-2">
          {shift.members.map((m) => (
            <li
              key={m.user._id}
              className="rounded-full border border-gray-border px-3 py-1 text-sm"
            >
              {m.user.name}{' '}
              <span className="text-xs text-text-gray capitalize">
                {m.position}
                {m.storeKeeper ? ' · store' : ''}
              </span>
            </li>
          ))}
          {!shift.members.length && (
            <li className="text-sm text-text-gray">Nobody at closing.</li>
          )}
        </ul>
      </section>

      {sales.bySeller.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold text-sm">Sales by seller</h3>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-border">
              {sales.bySeller.map((s) => (
                <tr key={s.name}>
                  <td className="py-1">{s.name}</td>
                  <td className="py-1 text-right text-text-gray">
                    {plural(s.count, 'sale')}
                  </td>
                  <td className="py-1 text-right font-medium">
                    {money(s.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {data.value.cash?.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold text-sm">Cash per cashier</h3>
          <p className="text-xs text-text-gray">
            Cash picked up from each drawer during the shift and the drawer
            count at the end, both signed by the cashier and a manager.
          </p>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-text-gray">
              <tr>
                <th className="py-1">Cashier</th>
                <th className="py-1 text-right">Picked up</th>
                <th className="py-1 text-right">Drawer count</th>
                <th className="py-1 text-right">Should have held</th>
                <th className="py-1 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-border">
              {data.value.cash.map((c) => {
                const last = c.cashups[c.cashups.length - 1];
                const v = last?.drawer?.variance;
                return (
                  <tr key={c.cashier?._id}>
                    <td className="py-1">
                      {c.cashier?.name}
                      {c.open > 0 && (
                        <span className="block text-xs text-amber-700">
                          {c.open} not signed off
                        </span>
                      )}
                    </td>
                    <td className="py-1 text-right">{money(c.picked)}</td>
                    <td className="py-1 text-right">
                      {last ? money(last.amount) : 'Not counted'}
                    </td>
                    <td className="py-1 text-right">
                      {last?.drawer ? money(last.drawer.expected) : '-'}
                    </td>
                    <td
                      className={`py-1 text-right font-medium ${v < 0 ? 'text-error' : v > 0 ? 'text-amber-600' : ''}`}
                    >
                      {v === undefined || v === null
                        ? '-'
                        : v === 0
                          ? 'Exact'
                          : v < 0
                            ? `${money(-v)} short`
                            : `${money(v)} over`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      <section className="flex flex-col gap-1">
        <h3 className="font-semibold text-sm">
          Closing stock at the work stations
        </h3>
        {closing?.items?.length ? (
          <>
            <p className="text-xs text-text-gray">
              {closing.counted
                ? `Counted${closing.countedAt ? ` · ${when(closing.countedAt)}` : ''}. What was not counted closed at the expected figure.`
                : 'Not counted: the closing is the expected figure.'}
            </p>
            <CountTable
              rows={closing.items}
              reasonPercent={closing.reasonPercent ?? 5}
              closing
            />
          </>
        ) : (
          <p className="text-sm text-text-gray">
            No stock moved at the work stations on this shift.
          </p>
        )}
      </section>

      {data.value.records?.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold text-sm">Production and waste</h3>
          <ShiftRecords records={data.value.records} />
        </section>
      )}

      <section className="flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setShowOpening((v) => !v)}
          aria-expanded={showOpening}
          className="self-start font-semibold text-sm flex items-center gap-2"
        >
          Opening stock
          <span className="text-xs text-brand-blue font-normal">
            {showOpening ? 'Hide' : 'Show'}
          </span>
        </button>
        {showOpening && (
          <div className="rounded-lg bg-[#f5f6f8] p-3">
            <ShiftOpening shiftId={id} open={false} />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-1">
        <button
          type="button"
          onClick={() => setShowIssues((v) => !v)}
          aria-expanded={showIssues}
          className="self-start font-semibold text-sm flex items-center gap-2"
        >
          Stock issues and returns
          <span className="text-xs text-brand-blue font-normal">
            {showIssues ? 'Hide' : 'Show'}
          </span>
        </button>
        {showIssues && (
          <div className="rounded-lg bg-[#f5f6f8] p-3">
            <ShiftIssues shiftId={id} focus={focusIssue} />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-1">
        <h3 className="font-semibold text-sm">What happened</h3>
        <ol className="flex flex-col gap-1 border-l-2 border-gray-border pl-3">
          {trail.map((t, i) => (
            <li key={i} className="text-sm">
              <span className="text-xs text-text-gray">{when(t.at)}</span>{' '}
              <span className="font-medium">{t.by || 'Someone'}</span> {t.text}
              {t.who ? `: ${t.who}` : ''}
              {t.note && (
                <span
                  className={`block text-xs ${t.action === 'closed' ? 'text-amber-800' : 'text-text-gray'}`}
                >
                  {t.note}
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
};

const PastShifts = ({ branch, focus = null, focusIssue = null }) => {
  const [range, setRange] = useState({ from: daysAgo(6), to: ymd(new Date()) });
  const [data, setData] = useState({ key: null, list: [], error: null });
  const [openId, setOpenId] = useState(focus);
  const key = `${branch}_${range.from}_${range.to}`;

  useEffect(() => {
    if (!branch) return undefined;
    let live = true;
    fetchShiftsService({
      branch,
      status: 'closed',
      from: range.from,
      to: range.to,
    }).then((r) => {
      if (live) setData({ key, list: r.data || [], error: r.error || null });
    });
    return () => {
      live = false;
    };
  }, [branch, range.from, range.to, key]);

  const ready = data.key === key;
  const list = ready ? data.list : [];
  // a notification for a shift outside the dates: show it anyway
  const shown =
    focus && ready && !list.some((s) => s._id === focus)
      ? [{ _id: focus, name: 'Shift', number: '', openedAt: null }, ...list]
      : list;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-2 bg-white rounded-xl p-3 text-sm">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-text-gray">From</span>
          <input
            type="date"
            value={range.from}
            max={range.to}
            onChange={(e) =>
              e.target.value && setRange({ ...range, from: e.target.value })
            }
            className={field}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-text-gray">To</span>
          <input
            type="date"
            value={range.to}
            min={range.from}
            onChange={(e) =>
              e.target.value && setRange({ ...range, to: e.target.value })
            }
            className={field}
          />
        </label>
        <div className="flex gap-1">
          {[
            ['Today', 0],
            ['7 days', 6],
            ['30 days', 29],
          ].map(([label, n]) => (
            <button
              key={label}
              type="button"
              onClick={() =>
                setRange({ from: daysAgo(n), to: ymd(new Date()) })
              }
              className="h-9 px-3 rounded-md border border-gray-border text-xs"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {!ready ? (
        <Spinner />
      ) : data.error ? (
        <p className="text-sm text-error">{data.error}</p>
      ) : shown.length === 0 ? (
        <p className="text-sm text-text-gray">
          No shifts closed in these dates.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((s) => {
            const isOpen = openId === s._id;
            return (
              <li key={s._id} className="bg-white rounded-xl px-4 py-3 text-sm">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : s._id)}
                  aria-expanded={isOpen}
                  className="w-full flex flex-wrap items-start justify-between gap-2 text-left"
                >
                  <span className="flex-1 min-w-0">
                    <span className="font-semibold">{s.name}</span>{' '}
                    <span className="text-xs text-text-gray">{s.number}</span>
                    {s.openedAt && (
                      <span className="block text-xs text-text-gray">
                        {when(s.openedAt)} – {when(s.closedAt)} ·{' '}
                        {s.members?.length || 0} staff
                        {s.closedBy ? ` · closed by ${s.closedBy}` : ''}
                      </span>
                    )}
                  </span>
                  {s.closing && !s.closing.counted && (
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-semibold">
                      Not counted
                    </span>
                  )}
                  {isOpen ? (
                    <FaChevronUp className="mt-1 text-text-gray" />
                  ) : (
                    <FaChevronDown className="mt-1 text-text-gray" />
                  )}
                </button>
                {isOpen && (
                  <PastShiftDetail
                    id={s._id}
                    focusIssue={s._id === focus ? focusIssue : null}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default PastShifts;
