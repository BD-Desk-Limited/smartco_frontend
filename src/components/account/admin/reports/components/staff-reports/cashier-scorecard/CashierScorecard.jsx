'use client';
import React, { useEffect, useState } from 'react';
import {
  FaArrowLeft,
  FaExclamationTriangle,
  FaFlag,
  FaSlidersH,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import {
  fetchCashierDetailService,
  fetchCashierScorecardService,
  saveStaffSettingsService,
} from '@/services/reportServices';
import {
  bucketLabel,
  formatCount,
  formatMoney,
  rangeLabel,
} from '../../../reportFormat';
import { duration } from '../../operations-reports/speed-of-service/SpeedOfService';
import { hourTick } from '../../sales-reports/sales-by-hour/hourFormat';
import ScoreRadar, { BALANCE_TEXT, RadarKey, SHORT_LABELS } from './ScoreRadar';

/*
  Staff Reports > "Cashier scorecard" (Pro: 'staff_reports'): every cashier at each branch against
  the branch median (the cashiers there with enough orders; a branch with too few is compared with
  every branch in view). Each figure scores 0-100, 50 being the median; the overall score is their
  weighted average. Flags: figures clearly worse than the median, or cash out by more than the
  company's flag amount. A row opens the cashier in full.
  (controllers/staffReportController.js, utilities/staffScore.js)
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap text-right';
const BAD = '#DC2626';
const GOOD = '#739400';
const one = (v) =>
  v === null || v === undefined
    ? '-'
    : Number(v).toLocaleString('en', { maximumFractionDigits: 1 });
const pct = (v) => (v === null || v === undefined ? '-' : `${one(v)}%`);
const WEEKDAYS = [
  { dow: 2, label: 'Mon' },
  { dow: 3, label: 'Tue' },
  { dow: 4, label: 'Wed' },
  { dow: 5, label: 'Thu' },
  { dow: 6, label: 'Fri' },
  { dow: 7, label: 'Sat' },
  { dow: 1, label: 'Sun' },
];
// why an order was handed over without its code (backend utilities/onlineTill.js)
const NO_CODE_LABELS = {
  receipt_lost: 'Receipt or code lost',
  printer_failed: 'The receipt didn’t print',
  phone_died: 'Their phone is off',
  other: 'Other',
};
const VOID_LABELS = {
  itemRemoved: 'Line removed',
  quantityReduced: 'Quantity reduced',
  cartCleared: 'Cart cleared',
  parkedDeleted: 'Parked order deleted',
};
const OUTCOME_LABELS = {
  deleted: 'Deleted while parked',
  cleared: 'Brought back, then cleared',
  leftParked: 'Left parked',
  notSold: 'Brought back, never sold',
};

// how each figure is shown
const showOf = (key, value, currency) => {
  if (value === null || value === undefined) return '-';
  if (key === 'salesPerHour' || key === 'averageBasket' || key === 'cash')
    return formatMoney(value, currency);
  if (['addOnRate', 'margin', 'withinTarget', 'discountShare'].includes(key))
    return pct(value);
  return one(value);
};

export const scoreTone = (s) =>
  s === null || s === undefined
    ? 'bg-gray-shadow10 text-text-gray'
    : s >= 60
      ? 'bg-green-shadow7 text-brand-green'
      : s < 40
        ? 'bg-red-50 text-red-700'
        : 'bg-gray-shadow10 text-text-black';

export const Score = ({ value, large = false }) => (
  <span
    className={`inline-flex items-center justify-center rounded-lg font-bold ${large ? 'text-2xl px-3 py-1' : 'text-sm px-2 py-0.5 min-w-10'} ${scoreTone(value)}`}
    title={
      value === null ? 'Not scored yet' : '50 = what they are compared with'
    }
  >
    {value === null || value === undefined ? '-' : one(value)}
  </span>
);

export const Kpi = ({ label, value, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const compareText = (c) =>
  c?.scope === 'branch'
    ? `the branch median (${c.cashiers} cashiers)`
    : `the median of all branches in view (${c?.cashiers || 0} cashiers): too few cashiers at the branch`;

const COLUMNS = [
  'salesPerHour',
  'averageBasket',
  'addOnRate',
  'margin',
  'withinTarget',
  'voidsPer100',
  'lostParksPer100',
  'discountShare',
  'registeredPer100',
  'cash',
];
const SHORT = {
  salesPerHour: 'Sales / hour',
  averageBasket: 'Basket',
  addOnRate: 'Add-ons',
  margin: 'Margin',
  withinTarget: 'In target',
  voidsPer100: 'Voids /100',
  lostParksPer100: 'Lost parks /100',
  discountShare: 'Given',
  registeredPer100: 'Registered /100',
  cash: 'Cash diff.',
};

/*
  One of the scorecard's numbers (the minimum orders, the cash flag): admins change it, managers
  see it. field: what is saved ({ [field]: value }); whole: whole numbers only. wrap: shapes what is
  sent (the production scorecard's go under { production }).
*/
const same = (payload) => payload;
export const NumberSetting = ({
  data,
  label,
  help,
  shown,
  field,
  min,
  max,
  whole,
  onSaved,
  wrap = same,
}) => {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const n = Number(text);
  const valid =
    text.trim() !== '' &&
    Number.isFinite(n) &&
    n >= min &&
    (!max || n <= max) &&
    (!whole || Number.isInteger(n));
  const save = async () => {
    setSaving(true);
    setMessage(null);
    const response = await saveStaffSettingsService(wrap({ [field]: n }));
    setSaving(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    setText('');
    setMessage({ error: false, text: 'Saved.' });
    onSaved();
  };
  return (
    <div className="rounded-lg border border-gray-border p-3 flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{label}</span>
        <span className="text-sm">
          Now: <strong>{shown}</strong>
        </span>
      </div>
      <p className="text-xs text-text-gray">{help}</p>
      {data.canEditSettings && (
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <input
            type="number"
            min={min}
            max={max}
            step={whole ? 1 : 'any'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="New value"
            aria-label={label}
            className="w-32 rounded-lg border border-gray-border px-2 py-1 text-sm"
          />
          <button
            type="button"
            disabled={!valid || saving}
            onClick={save}
            className="rounded-lg bg-brand-green text-white px-3 py-1 text-sm disabled:opacity-50"
          >
            Save
          </button>
          {message && (
            <span
              className="text-xs"
              style={{ color: message.error ? BAD : undefined }}
            >
              {message.text}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

/*
  The weight of each figure in the overall score: the organisation's own (admins set them, managers
  see them). Whole numbers 0-100; what counts is each one's share of the total. 0 leaves the figure
  out of the score (it is still shown and flagged).
*/
export const Weights = ({ data, onSaved, wrap = same }) => {
  const [draft, setDraft] = useState(null); // { key: text } while editing
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const editing = draft !== null;
  const values = editing
    ? Object.fromEntries(data.metrics.map((m) => [m.key, Number(draft[m.key])]))
    : Object.fromEntries(data.metrics.map((m) => [m.key, m.weight]));
  const invalid = data.metrics.some((m) => {
    const v = values[m.key];
    return !Number.isInteger(v) || v < 0 || v > 100;
  });
  const total = invalid ? 0 : Object.values(values).reduce((a, b) => a + b, 0);
  const save = async (weights) => {
    setSaving(true);
    setMessage(null);
    const response = await saveStaffSettingsService(wrap({ weights }));
    setSaving(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    setDraft(null);
    setMessage({ error: false, text: 'Weights saved.' });
    onSaved();
  };
  return (
    <div className="rounded-lg border border-gray-border p-3 flex flex-col gap-2 text-text-black">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          Weights{' '}
          <span className="font-normal text-xs text-text-gray">
            {data.customWeights ? "your organisation's" : 'the defaults'}
          </span>
        </span>
        {data.canEditSettings && !editing && (
          <button
            type="button"
            onClick={() =>
              setDraft(
                Object.fromEntries(
                  data.metrics.map((m) => [m.key, String(m.weight)])
                )
              )
            }
            className="text-sm text-brand-blue hover:underline"
          >
            Change weights
          </button>
        )}
      </div>
      <table className="w-full text-sm">
        <thead className="text-xs text-text-gray">
          <tr>
            <th className="text-left py-1 font-medium">Figure</th>
            <th className="text-right py-1 font-medium">Weight</th>
            <th className="text-right py-1 font-medium">Share of score</th>
            <th className="text-right py-1 font-medium">Default</th>
          </tr>
        </thead>
        <tbody>
          {data.metrics.map((m) => (
            <tr key={m.key} className="border-t border-gray-border">
              <td className="py-1">
                {m.label}
                {m.better === 'lower' && (
                  <span className="text-xs text-text-gray">
                    {' '}
                    (less is better)
                  </span>
                )}
              </td>
              <td className="py-1 text-right">
                {editing ? (
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={draft[m.key]}
                    aria-label={`Weight of ${m.label}`}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, [m.key]: e.target.value }))
                    }
                    className="w-20 rounded-md border border-gray-border px-2 py-0.5 text-right"
                  />
                ) : (
                  m.weight
                )}
              </td>
              <td className="py-1 text-right font-medium">
                {total > 0 ? `${one((values[m.key] / total) * 100)}%` : '-'}
              </td>
              <td className="py-1 text-right text-text-gray">
                {m.defaultWeight}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editing && (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={saving || invalid || total === 0}
            onClick={() => save(values)}
            className="rounded-lg bg-brand-green text-white px-3 py-1 text-sm disabled:opacity-50"
          >
            Save weights
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => setDraft(null)}
            className="text-sm text-text-gray hover:underline"
          >
            Cancel
          </button>
          {data.customWeights && (
            <button
              type="button"
              disabled={saving}
              onClick={() => save(null)}
              className="text-sm text-brand-blue hover:underline"
            >
              Back to the defaults
            </button>
          )}
          <span className="text-xs text-text-gray">
            Whole numbers 0-100; each one&apos;s share of the total is what
            counts. 0 leaves a figure out of the score (it is still shown and
            flagged).
          </span>
        </div>
      )}
      {(invalid || (editing && total === 0)) && (
        <p className="text-xs" style={{ color: BAD }}>
          Each weight is a whole number from 0 to 100, and at least one is above
          0.
        </p>
      )}
      {message && (
        <p
          className="text-xs"
          style={{ color: message.error ? BAD : undefined }}
        >
          {message.text}
        </p>
      )}
    </div>
  );
};

const balanceNote = (b) =>
  b
    ? `${BALANCE_TEXT[b.label]}: strongest ${SHORT_LABELS[b.strongest]}, weakest ${SHORT_LABELS[b.weakest]}`
    : '';

/*
  Everything the scorecard is set with, in one place: the orders a cashier needs to be scored, the
  cash flag amount and the weights. Admins change them; managers see them.
*/
const ScoreSettings = ({ data, onSaved }) => (
  <section className="mx-3 sm:mx-5 rounded-xl border border-brand-green/40 bg-green-shadow7/30 p-3 flex flex-col gap-3 text-sm">
    <div>
      <h3 className="font-semibold">Scorecard settings</h3>
      <p className="text-xs text-text-gray">
        {data.canEditSettings
          ? 'For your whole organisation: every branch, and the dashboard card, use them.'
          : 'Set by an admin for the whole organisation.'}
      </p>
    </div>
    <div className="grid md:grid-cols-2 gap-3">
      <NumberSetting
        data={data}
        label="Orders before a cashier is scored"
        help={`Fewer orders than this in the period: figures shown, no score or flags. A low-volume business can judge on fewer (default ${data.defaultMinOrders}).`}
        shown={`${data.minOrders} orders`}
        field="minOrders"
        min={1}
        max={data.maxMinOrders}
        whole
        onSaved={onSaved}
      />
      <NumberSetting
        data={data}
        label="Cash flag"
        help="A cashier is flagged when their cash-ups or spot checks are out (short or over) by more than this."
        shown={formatMoney(data.cashFlag, data.currency)}
        field="cashFlag"
        min={0.01}
        onSaved={onSaved}
      />
    </div>
    <Weights data={data} onSaved={onSaved} />
  </section>
);

const HowItWorks = ({ data }) => (
  <details className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 text-sm">
    <summary className="cursor-pointer font-semibold">
      How the score works
    </summary>
    <div className="mt-2 flex flex-col gap-2 text-text-gray">
      <p>
        Every cashier is compared with the other cashiers at the same branch:
        the <strong>branch median</strong> of each figure, over the cashiers
        with {data.minOrders} or more orders. A branch with fewer than{' '}
        {data.minPeers} such cashiers is compared with all the branches in view.
        Cashiers with fewer than {data.minOrders} orders show their figures but
        get no score or flags yet.
      </p>
      <p>
        Each figure scores 0 to 100: <strong>50 is the median</strong>; twice
        the median scores 100 (or 0 for voids, lost parks and discounts, where
        less is better). Cash is scored against the flag amount: no difference
        100, the flag amount 50, twice it 0. The overall score is the weighted
        average of the figures the cashier has, with your organisation&apos;s
        weights (Scorecard settings).
      </p>
      <p>
        Balance: how evenly a cashier scores across the figures (the spread of
        their figure scores). Balanced: within about 12 points of their own
        average; skewed: more than 22. The star charts show the same thing.
      </p>
      <p>
        Hours: time on shift (branches with shifts on), never fewer than the
        hours the cashier made a sale in; without shifts, those selling hours.
        Refunds are not counted: managers give them.
      </p>
    </div>
  </details>
);

// ---- one cashier in full ----
const CashierDetail = ({ seller, filters, onBack }) => {
  const { from, to, branchIds, exclude, taxBasis, discounts } = filters;
  const shifts = exclude?.shifts;
  const requestKey = JSON.stringify({
    seller,
    from,
    to,
    branchIds,
    exclude: shifts?.length ? { shifts } : null,
    taxBasis,
    discounts,
  });
  const [result, setResult] = useState({ key: null, data: null, error: null });
  useEffect(() => {
    let current = true;
    fetchCashierDetailService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      setResult({
        key: requestKey,
        data: response.data || null,
        error: response.error || null,
      });
    });
    return () => {
      current = false;
    };
  }, [requestKey]);

  const back = (
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-2 text-sm text-brand-blue hover:underline px-3 sm:px-5"
    >
      <FaArrowLeft aria-hidden /> All cashiers
    </button>
  );
  if (result.key !== requestKey) return <Spinner />;
  if (result.error || !result.data) {
    return (
      <div className="flex flex-col gap-4 bg-white py-5">
        {back}
        <ErrorInterface error={result.error || 'Nothing to show'} />
      </div>
    );
  }
  const d = result.data;
  const currency = d.currency;
  const topOrders = Math.max(1, ...d.grid.map((c) => c.orders));
  const cellOf = new Map(d.grid.map((c) => [`${c.dow}-${c.hour}`, c.orders]));
  const hours = d.grid.map((c) => c.hour);
  const firstHour = hours.length ? Math.min(...hours) : 8;
  const lastHour = hours.length ? Math.max(...hours) : 20;
  const hourList = Array.from(
    { length: lastHour - firstHour + 1 },
    (_, i) => firstHour + i
  );

  return (
    <div className="flex flex-col gap-4 bg-white pb-5">
      {back}
      <div className="px-3 sm:px-5">
        <h2 className="text-lg font-semibold">{d.seller.name}</h2>
      </div>

      {d.rows.map((r) => (
        <section
          key={r.branch}
          className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto"
        >
          <div className="px-3 sm:px-4 pt-3 flex flex-wrap items-center gap-3">
            <Score value={r.score} large />
            <div>
              <h3 className="font-semibold">{r.branchName}</h3>
              <p className="text-xs text-text-gray">
                {formatCount(r.orders)} orders over {one(r.hours)}{' '}
                {r.hoursFrom === 'shift' ? 'hours on shift' : 'selling hours'}.
                Compared with {compareText(r.compareWith)}.
                {!r.judged &&
                  ` Fewer than ${d.minOrders} orders: no score or flags yet.`}
              </p>
              {r.balance && (
                <p className="text-xs mt-1">
                  <strong>{balanceNote(r.balance)}</strong>
                </p>
              )}
            </div>
          </div>
          <div className="px-3 sm:px-4 pt-2 max-w-xl">
            <ScoreRadar
              metrics={d.metrics}
              scores={r.scores}
              valueOf={(k) => showOf(k, r.figures[k], currency)}
              size={300}
            />
            <RadarKey />
          </div>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Figure</th>
                <th className={`${th} text-right`}>Theirs</th>
                <th className={`${th} text-right`}>Median</th>
                <th className={`${th} text-right`}>Score</th>
                <th className={`${th} text-right`}>Weight</th>
              </tr>
            </thead>
            <tbody>
              {d.metrics.map((m) => {
                const flag = r.flags.find((f) => f.key === m.key);
                return (
                  <tr key={m.key} className="border-t border-gray-border">
                    <td className="px-3 py-2">
                      {m.label}
                      {flag && (
                        <span className="ml-2 text-xs" style={{ color: BAD }}>
                          <FaFlag className="inline" aria-hidden /> {flag.why}
                        </span>
                      )}
                    </td>
                    <td
                      className={`${td} font-medium`}
                      style={{ color: flag ? BAD : undefined }}
                    >
                      {showOf(m.key, r.figures[m.key], currency)}
                    </td>
                    <td className={`${td} text-text-gray`}>
                      {m.key === 'cash'
                        ? `flag at ${formatMoney(d.cashFlag, currency)}`
                        : showOf(m.key, r.medians[m.key], currency)}
                    </td>
                    <td className={td}>
                      <Score value={r.scores[m.key]} />
                    </td>
                    <td className={`${td} text-text-gray`}>{m.weight}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="px-3 py-2 text-xs text-text-gray">
            Sales {formatMoney(r.sales, currency)}, gross profit{' '}
            {formatMoney(r.grossProfit, currency)}, average service{' '}
            {duration(r.averageService)}, {r.voids} void(s) worth{' '}
            {formatMoney(r.voidValue, currency)}, {r.registered} customer(s)
            registered
            {r.noCodeHandovers
              ? `, ${r.noCodeHandovers} order(s) handed over without a code`
              : ''}
            {r.cash.count
              ? `, ${r.cash.count} cash count(s): ${formatMoney(r.cash.short, currency)} short, ${formatMoney(r.cash.over, currency)} over`
              : ', no cash counts'}
            .
          </p>
        </section>
      ))}

      {d.weeks.length > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
          <h3 className="font-semibold px-3 sm:px-4 pt-3">Week by week</h3>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Week of</th>
                <th className={`${th} text-right`}>Orders</th>
                <th className={`${th} text-right`}>Sales</th>
                <th className={`${th} text-right`}>Basket</th>
                <th className={`${th} text-right`}>Voids /100</th>
                <th className={`${th} text-right`}>In target</th>
              </tr>
            </thead>
            <tbody>
              {d.weeks.map((w) => (
                <tr key={w.week} className="border-t border-gray-border">
                  <td className="px-3 py-2">{bucketLabel(w.week)}</td>
                  <td className={td}>{formatCount(w.orders)}</td>
                  <td className={td}>{formatMoney(w.sales, currency)}</td>
                  <td className={td}>
                    {formatMoney(w.averageBasket, currency)}
                  </td>
                  <td className={td}>{one(w.voidsPer100)}</td>
                  <td className={td}>{pct(w.withinTarget)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {d.grid.length > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 overflow-x-auto">
          <h3 className="font-semibold">When they sell</h3>
          <p className="text-xs text-text-gray">
            Orders by weekday and hour ({d.timezone} time). Darker: more orders.
          </p>
          <table className="text-xs border-separate border-spacing-0.5 mt-2">
            <thead>
              <tr>
                <th />
                {hourList.map((h) => (
                  <th key={h} className="font-normal text-text-gray px-1">
                    {hourTick(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {WEEKDAYS.map((w) => (
                <tr key={w.dow}>
                  <th className="font-normal text-text-gray pr-2 text-left">
                    {w.label}
                  </th>
                  {hourList.map((h) => {
                    const v = cellOf.get(`${w.dow}-${h}`) || 0;
                    const t = v / topOrders;
                    return (
                      <td
                        key={h}
                        title={`${w.label} ${hourTick(h)}: ${v} order(s)`}
                        className="h-7 min-w-7 rounded text-center"
                        style={{
                          background: v
                            ? `rgba(115, 148, 0, ${0.12 + 0.88 * t})`
                            : '#F4F6F8',
                          color: t > 0.6 ? '#fff' : undefined,
                        }}
                      >
                        {v || ''}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {d.voids.length > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
          <h3 className="font-semibold px-3 sm:px-4 pt-3">Latest voids</h3>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>When</th>
                <th className={`${th} text-left`}>What</th>
                <th className={`${th} text-left`}>Items</th>
                <th className={`${th} text-right`}>Value</th>
              </tr>
            </thead>
            <tbody>
              {d.voids.map((v, i) => (
                <tr key={i} className="border-t border-gray-border">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {new Date(v.at).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">{VOID_LABELS[v.kind] || v.kind}</td>
                  <td className="px-3 py-2">
                    {v.items.map((x) => `${x.quantity} x ${x.name}`).join(', ')}
                  </td>
                  <td className={td}>{formatMoney(v.value, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {d.noCode?.length > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
          <h3 className="font-semibold px-3 sm:px-4 pt-3">
            Handed over without a code
          </h3>
          <p className="px-3 sm:px-4 text-xs text-text-gray">
            Online and kiosk orders the customer couldn&apos;t show the code
            for, each approved by a manager or admin. Not scored.
          </p>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>When</th>
                <th className={`${th} text-left`}>Order</th>
                <th className={`${th} text-left`}>Why</th>
                <th className={`${th} text-left`}>Approved by</th>
                <th className={`${th} text-right`}>Value</th>
              </tr>
            </thead>
            <tbody>
              {d.noCode.map((x, i) => (
                <tr key={i} className="border-t border-gray-border">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {new Date(x.at).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">{x.orderNumber}</td>
                  <td className="px-3 py-2">
                    {NO_CODE_LABELS[x.reason] || x.reason}
                    {x.note ? `: ${x.note}` : ''}
                  </td>
                  <td className="px-3 py-2">{x.approvedBy || '-'}</td>
                  <td className={td}>{formatMoney(x.value, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {d.lost.length > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
          <h3 className="font-semibold px-3 sm:px-4 pt-3">
            Parked orders lost
          </h3>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Parked</th>
                <th className={`${th} text-left`}>What became of it</th>
                <th className={`${th} text-right`}>Value</th>
              </tr>
            </thead>
            <tbody>
              {d.lost.map((l) => (
                <tr key={l.orderId} className="border-t border-gray-border">
                  <td className="px-3 py-2 whitespace-nowrap">
                    {new Date(l.at).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">
                    {OUTCOME_LABELS[l.outcome] || l.outcome}
                  </td>
                  <td className={td}>{formatMoney(l.value, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {d.cash.length > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
          <h3 className="font-semibold px-3 sm:px-4 pt-3">
            Cash-ups and spot checks
          </h3>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Day</th>
                <th className={`${th} text-left`}>Count</th>
                <th className={`${th} text-right`}>Expected</th>
                <th className={`${th} text-right`}>Counted</th>
                <th className={`${th} text-right`}>Difference</th>
              </tr>
            </thead>
            <tbody>
              {d.cash.map((c) => (
                <tr key={c.number} className="border-t border-gray-border">
                  <td className="px-3 py-2">{bucketLabel(c.day)}</td>
                  <td className="px-3 py-2">
                    {c.kind === 'cashup' ? 'Cash-up' : 'Spot check'} {c.number}
                  </td>
                  <td className={td}>{formatMoney(c.expected, currency)}</td>
                  <td className={td}>{formatMoney(c.counted, currency)}</td>
                  <td
                    className={`${td} font-medium`}
                    style={{
                      color:
                        Math.abs(c.variance) > d.cashFlag
                          ? BAD
                          : c.variance === 0
                            ? GOOD
                            : undefined,
                    }}
                  >
                    {c.variance > 0 ? '+' : ''}
                    {formatMoney(c.variance, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};

// ---- every cashier ----
const CashierScorecard = ({ filters, onLoaded }) => {
  const { from, to, branchIds, exclude, taxBasis, discounts } = filters;
  const shifts = exclude?.shifts;
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    exclude: shifts?.length ? { shifts } : null,
    taxBasis,
    discounts,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;
  const [open, setOpen] = useState(null); // a cashier's id
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchCashierScorecardService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      setData(response.data || null);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const periodName = rangeLabel(from, to);

  useEffect(() => {
    if (!data) return;
    const s = data.summary;
    const flagged = data.rows.filter((r) => r.flags.length);
    let insight = s.cashiers
      ? `${periodName}: ${s.cashiers} cashier(s), ${s.judged} with enough orders to score.`
      : `${periodName}: no sales.`;
    if (s.topPerHour)
      insight += ` Most sales per hour: ${s.topPerHour.name} (${formatMoney(s.topPerHour.value, data.currency)}, median ${formatMoney(s.medianPerHour, data.currency)}).`;
    if (flagged.length) {
      const f = flagged[0];
      insight += ` To talk about: ${f.name} (${f.flags.map((x) => x.label.toLowerCase()).join(', ')})${flagged.length > 1 ? ` and ${flagged.length - 1} more` : ''}.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Cashier scorecard',
        fileName: `cashier-scorecard_${from}_${to}`,
        metadata: {
          Report: 'Cashier scorecard',
          Period: periodName,
          Score: '0-100, 50 = the median of the cashiers compared with',
          'Cash flag': formatMoney(data.cashFlag, data.currency),
          Generated: new Date().toLocaleString(),
        },
        data: data.rows.map((r) => ({
          Cashier: r.name,
          Branch: r.branchName,
          'Compared with':
            r.compareWith?.scope === 'branch' ? 'branch' : 'all branches',
          Score: r.score ?? '',
          Flags: r.flags.map((f) => f.label).join('; '),
          Hours: r.hours,
          'Hours from': r.hoursFrom,
          Orders: r.orders,
          Sales: r.sales,
          'Gross profit': r.grossProfit,
          ...Object.fromEntries(
            data.metrics.map((m) => [m.label, r.figures[m.key] ?? ''])
          ),
        })),
      },
    });
  }, [data, periodName, from, to, onLoaded]);

  if (open) {
    return (
      <CashierDetail
        seller={open}
        filters={filters}
        onBack={() => setOpen(null)}
      />
    );
  }

  if (error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 bg-white">
        <ErrorInterface error={error} />
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-brand-blue text-sm hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <Spinner />;

  const s = data.summary;
  const currency = data.currency;
  const groups = data.medians
    .map((b) => ({
      ...b,
      rows: data.rows.filter((r) => r.branch === b.branch),
    }))
    .filter((g) => g.rows.length);

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      <div className="px-3 sm:px-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-text-gray max-w-xl">
          Each cashier against the branch median. Score 50 = the median; flags:
          clearly worse than it. Click a cashier for the breakdown.
        </p>
        <button
          type="button"
          aria-expanded={showSettings}
          onClick={() => setShowSettings((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-border px-3 py-1.5 text-sm hover:bg-gray-shadow10"
        >
          <FaSlidersH aria-hidden /> Scorecard settings
        </button>
      </div>
      {showSettings && (
        <ScoreSettings data={data} onSaved={() => setAttempt((n) => n + 1)} />
      )}

      {s.cashiers === 0 ? (
        <p className="text-sm text-text-gray py-10 text-center">
          No sales in this period.
        </p>
      ) : (
        <>
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
            <Kpi
              label="Cashiers"
              value={formatCount(s.cashiers)}
              note={`${s.judged} with ${data.minOrders}+ orders (scored)`}
            />
            <Kpi
              label="Most sales per hour"
              value={
                s.topPerHour ? formatMoney(s.topPerHour.value, currency) : '-'
              }
              note={s.topPerHour?.name || ''}
            />
            <Kpi
              label="Median sales per hour"
              value={
                s.medianPerHour === null
                  ? '-'
                  : formatMoney(s.medianPerHour, currency)
              }
              note="of the scored cashiers"
            />
            <Kpi
              label="Flagged"
              value={
                <span style={{ color: s.flagged ? BAD : undefined }}>
                  {formatCount(s.flagged)}
                </span>
              }
              note="cashier(s) with something to talk about"
            />
          </section>

          <HowItWorks data={data} />

          {groups.map((g) => (
            <section
              key={g.branch}
              className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto"
            >
              <div className="px-3 sm:px-4 pt-3">
                <h3 className="font-semibold">{g.name}</h3>
                <p className="text-xs text-text-gray">
                  Compared with {compareText(g.rows[0].compareWith)}.
                </p>
              </div>
              <table className="w-full text-sm mt-2">
                <thead className="bg-gray-shadow10">
                  <tr>
                    <th className={`${th} text-left`}>Cashier</th>
                    <th className={`${th} text-right`}>Score</th>
                    <th className={`${th} text-left`}>Balance</th>
                    <th className={`${th} text-left`}>Flags</th>
                    <th className={`${th} text-right`}>Hours</th>
                    <th className={`${th} text-right`}>Orders</th>
                    {COLUMNS.map((k) => (
                      <th key={k} className={`${th} text-right`}>
                        {SHORT[k]}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-gray-shadow10/50 text-text-gray">
                    <td className="px-3 py-2 font-medium">Median</td>
                    <td className={td}>50</td>
                    <td className="px-3 py-2 text-xs" />
                    <td className="px-3 py-2 text-xs">what is compared with</td>
                    <td className={td} />
                    <td className={td} />
                    {COLUMNS.map((k) => (
                      <td key={k} className={td}>
                        {k === 'cash'
                          ? `flag ${formatMoney(data.cashFlag, currency, { compact: true })}`
                          : showOf(k, g.medians[k], currency)}
                      </td>
                    ))}
                  </tr>
                  {g.rows.map((r) => (
                    <tr
                      key={r.key}
                      onClick={() => setOpen(r.seller)}
                      className={`border-t border-gray-border cursor-pointer hover:bg-gray-shadow10 ${r.judged ? '' : 'text-text-gray'}`}
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="font-medium">{r.name}</span>
                        {r.removed && (
                          <span className="ml-1 text-xs">(past user)</span>
                        )}
                        {!r.judged && (
                          <span className="block text-xs">
                            under {data.minOrders} orders
                          </span>
                        )}
                      </td>
                      <td className={td}>
                        <Score value={r.score} />
                      </td>
                      <td className="px-3 py-2 text-xs whitespace-nowrap">
                        {r.balance ? (
                          <span title={balanceNote(r.balance)}>
                            <span className="font-medium text-text-black">
                              {BALANCE_TEXT[r.balance.label]}
                            </span>
                            <span className="block text-text-gray">
                              best: {SHORT_LABELS[r.balance.strongest]}
                            </span>
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex flex-wrap gap-1 max-w-56">
                          {r.flags.map((f) => (
                            <span
                              key={f.key}
                              title={`${f.label}: ${f.why}`}
                              className="inline-flex items-center gap-1 rounded-full bg-red-50 text-red-700 px-2 py-0.5 text-xs whitespace-nowrap"
                            >
                              <FaExclamationTriangle aria-hidden />
                              {SHORT[f.key]}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className={td}>
                        {one(r.hours)}
                        <span className="block text-xs text-text-gray">
                          {r.hoursFrom === 'shift' ? 'on shift' : 'selling'}
                        </span>
                      </td>
                      <td className={td}>{formatCount(r.orders)}</td>
                      {COLUMNS.map((k) => {
                        const flagged = r.flags.some((f) => f.key === k);
                        return (
                          <td
                            key={k}
                            className={`${td} ${flagged ? 'font-semibold' : ''}`}
                            style={{ color: flagged ? BAD : undefined }}
                          >
                            {showOf(k, r.figures[k], currency)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {g.rows.some((r) => r.judged) && (
                <div className="border-t border-gray-border px-3 sm:px-4 py-3 flex flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-semibold text-sm">
                      Where each cashier is strong
                    </h4>
                    <RadarKey />
                  </div>
                  <p className="text-xs text-text-gray">
                    A round shape is a balanced cashier; a spiky one is strong
                    in some figures and weak in others. Click one for the
                    breakdown.
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                    {g.rows
                      .filter((r) => r.judged)
                      .map((r) => (
                        <li key={r.key}>
                          <button
                            type="button"
                            onClick={() => setOpen(r.seller)}
                            className="w-full rounded-lg border border-gray-border p-2 text-left hover:border-brand-green"
                          >
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-medium text-sm truncate">
                                {r.name}
                              </span>
                              <Score value={r.score} />
                            </span>
                            <span className="block text-xs text-text-gray">
                              {balanceNote(r.balance)}
                            </span>
                            <ScoreRadar
                              metrics={data.metrics}
                              scores={r.scores}
                              valueOf={(k) => showOf(k, r.figures[k], currency)}
                              size={220}
                              compact
                            />
                          </button>
                        </li>
                      ))}
                  </ul>
                </div>
              )}
            </section>
          ))}
        </>
      )}
    </div>
  );
};

export default CashierScorecard;
