'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  FaArrowLeft,
  FaCheckCircle,
  FaChevronDown,
  FaChevronUp,
  FaExclamationTriangle,
  FaFlag,
  FaRedo,
  FaSearch,
  FaSyncAlt,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { formatMoney } from '@/components/account/admin/reports/reportFormat';
import {
  cancelStockTakeService,
  decideLateService,
  decideWaitingService,
  fetchReviewService,
  postStockTakeService,
  reopenCountingService,
  saveReviewItemService,
  sendForRecountService,
} from '@/services/stockTakeServices';
import {
  acceptTransferService,
  disputeTransferService,
} from '@/services/transferServices';
import { StaffCounts } from './StaffSheets';
import { fmt } from './CountCard';
import ReviewActivity from './ReviewActivity';

/*
  Reviewing a stock take once counting has finished (utilities/stockReview.js on the server):
    - each material counted (every area added up, the stores and what is in use) against what the
      system expected at the time of its last count, biggest % difference first
    - how it moved: from the last count (or a month back) through purchases, transfers,
      production, sales and waste (by when they happened, late entries ticked included) to what
      was expected, the count and the variance; late entries left unticked; and, apart, what is
      waiting for approval with the variance once it is in; and the variance outcome: what sales and
      production should have used by their recipes against what the count says was used
    - the activity since the last stock take (ReviewActivity): what is waiting is approved here
      (production, waste, transfers to receive; staff counts above), and entries that reached the
      system after the count but happened before it are ticked ("Refresh" checks for more)
    - per material: a reason (needed over the company's variance limit, set in the stock take
      setup), a mark to investigate, stock moved to in use after the stores were counted
      (counted twice otherwise), or a recount (staff counts with it go back to their counters)
    - "Post stock take" corrects the stock at batch cost; a posted one shows what changed.
      onChanged: the stock take went back to counting (reopened, recount)
*/
const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'diff', label: 'Differences' },
  { value: 'reason', label: 'Need a reason' },
  { value: 'investigate', label: 'To investigate' },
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
const clock = (value) =>
  new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
const EPS = 1e-6;
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmt(Math.abs(n))}`;
const pctText = (p) => `${p > 0 ? '+' : p < 0 ? '−' : ''}${fmt(Math.abs(p))}%`;
const tone = (n) =>
  n < -EPS ? 'text-red-700' : n > EPS ? 'text-green-700' : 'text-text-gray';

const Kpi = ({ label, value, className = '' }) => (
  <div className="bg-white rounded-xl border border-gray-border p-3 flex flex-col gap-0.5">
    <span className="text-[11px] uppercase tracking-wide text-text-gray">
      {label}
    </span>
    <span className={`text-lg font-semibold ${className}`}>{value}</span>
  </div>
);

// one line of "how it moved" (note: a small line under the label)
const MoveRow = ({
  label,
  value,
  unit,
  strong,
  sign = '',
  note,
  className = '',
}) =>
  value === 0 && !strong ? null : (
    <tr
      className={`${strong ? 'font-semibold border-t border-gray-border' : ''} ${className}`}
    >
      <td className="py-1 pr-3">
        {label}
        {note && (
          <span className="block text-[11px] font-normal text-text-gray">
            {note}
          </span>
        )}
      </td>
      <td className="py-1 text-right whitespace-nowrap align-top">
        {sign}
        {fmt(Math.abs(value))} {unit}
      </td>
    </tr>
  );

// the lines of "how it moved", in order: [key, label, comes in]
const MOVE_LINES = [
  ['purchased', 'Bought', true],
  ['transferIn', 'Transferred in', true],
  ['made', 'Made', true],
  ['transferOut', 'Transferred out', false],
  ['sold', 'Sold', false],
  ['converted', 'Used in production', false],
  ['disposed', 'Wasted', false],
];
const MOVE_WORD = {
  purchased: 'bought',
  transferIn: 'transferred in',
  made: 'made',
  transferOut: 'transferred out',
  sold: 'sold',
  converted: 'used in production',
  disposed: 'wasted',
};
const kindsText = (byKind) =>
  Object.entries(byKind || {})
    .map(([k, q]) => `${MOVE_WORD[k] || k} ${fmt(q)}`)
    .join(', ');

// the reviewer's decision on one material
const Decision = ({ item, reasonPercent, onSave, busy }) => {
  const [draft, setDraft] = useState({
    reason: item.reason,
    investigate: item.investigate,
    issued: item.issued ? String(item.issued) : '',
    issuedReason: item.issuedReason,
  });
  const changed =
    draft.reason !== item.reason ||
    draft.investigate !== item.investigate ||
    Number(draft.issued || 0) !== Number(item.issued || 0) ||
    draft.issuedReason !== item.issuedReason;
  const unit = item.material.unit;
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-gray-border bg-gray-50 p-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">
          Reason{' '}
          <span className="font-normal text-text-gray">
            (why the variance is over ±{reasonPercent}%)
          </span>
          {item.needsReason ? (
            <span className="text-red-700"> needed</span>
          ) : (
            <span className="text-text-gray font-normal"> · optional</span>
          )}
        </span>
        <input
          value={draft.reason}
          maxLength={500}
          onChange={(e) => setDraft({ ...draft, reason: e.target.value })}
          placeholder="e.g. spillage not recorded, delivery short"
          className="h-9 rounded-md border border-gray-border px-2 bg-white"
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={draft.investigate}
          onChange={(e) =>
            setDraft({ ...draft, investigate: e.target.checked })
          }
        />
        <FaFlag className="text-amber-600" /> Mark to investigate
      </label>
      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="font-medium">
          Moved to in use after the stores were counted
        </legend>
        <span className="text-xs text-text-gray">
          Stock taken from the stores to a work station after the stores were
          counted is counted twice: once in the store, again in use. Enter it to
          take it off.
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={draft.issued}
            onChange={(e) => setDraft({ ...draft, issued: e.target.value })}
            placeholder="0"
            aria-label="Moved to in use"
            className="h-9 w-24 rounded-md border border-gray-border px-2 bg-white"
          />
          <span className="text-xs text-text-gray">{unit}</span>
          {Number(draft.issued) > 0 && (
            <input
              value={draft.issuedReason}
              maxLength={500}
              onChange={(e) =>
                setDraft({ ...draft, issuedReason: e.target.value })
              }
              placeholder="Why? e.g. a box taken to the line at 11"
              aria-label="Why it was moved"
              className="h-9 flex-1 min-w-[12rem] rounded-md border border-gray-border px-2 bg-white"
            />
          )}
        </div>
      </fieldset>
      <div className="flex justify-end">
        <button
          type="button"
          disabled={!changed || busy}
          onClick={() =>
            onSave({
              reason: draft.reason,
              investigate: draft.investigate,
              issued: Number(draft.issued || 0),
              issuedReason: draft.issuedReason,
            })
          }
          className="h-9 px-4 rounded-md bg-brand-blue text-white text-sm disabled:opacity-40"
        >
          Save
        </button>
      </div>
    </div>
  );
};

// one material: the summary line, and everything behind it when opened
const ReviewItem = ({
  item,
  open,
  onToggle,
  posted,
  money,
  reasonPercent,
  onSave,
  busy,
  recount,
  onRecount,
}) => {
  const unit = item.material.unit;
  const m = item.moved;
  const diff = Math.abs(item.variance) > EPS;
  return (
    <li
      className={`bg-white rounded-xl border ${item.needsReason && !item.reason && !posted ? 'border-red-300' : 'border-gray-border'}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full flex flex-wrap items-start justify-between gap-2 p-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="font-semibold uppercase break-words">
            {item.material.name}
          </span>
          <span className="flex flex-wrap gap-1 mt-1">
            {!posted && item.needsReason && !item.reason && (
              <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[11px] font-semibold">
                Needs a reason
              </span>
            )}
            {!posted && item.waiting > 0 && (
              <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-semibold">
                {item.waiting} waiting for approval
              </span>
            )}
            {item.investigate && (
              <span className="rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[11px] font-semibold flex items-center gap-1">
                <FaFlag /> Investigate
              </span>
            )}
            {item.recount && (
              <span className="rounded-full bg-blue-100 text-brand-blue px-2 py-0.5 text-[11px] font-semibold">
                {item.recount.done ? 'Recounted' : 'Recount asked'}
              </span>
            )}
            {item.reason && (
              <span className="text-[11px] text-text-gray truncate max-w-[16rem]">
                {item.reason}
              </span>
            )}
          </span>
          <span className="block text-xs text-text-gray mt-1">
            Counted {fmt(item.actual)} · expected {fmt(item.expected)} {unit}
          </span>
        </span>
        <span className="flex items-start gap-2">
          <span className="text-right">
            <span
              className={`block font-semibold whitespace-nowrap ${tone(item.variance)}`}
            >
              {diff ? (
                <>
                  {signed(item.variance)} {unit}
                </>
              ) : (
                <span className="flex items-center gap-1">
                  <FaCheckCircle /> Matches
                </span>
              )}
            </span>
            {diff && (
              <span className={`block text-xs ${tone(item.variance)}`}>
                {pctText(item.percent)} · {money(item.value)}
              </span>
            )}
          </span>
          {open ? (
            <FaChevronUp className="mt-1 text-text-gray" />
          ) : (
            <FaChevronDown className="mt-1 text-text-gray" />
          )}
        </span>
      </button>

      {open && (
        <div className="border-t border-gray-border p-3 flex flex-col gap-4 text-sm">
          {posted ? (
            <section className="flex flex-col gap-1">
              <h4 className="font-semibold">What posting changed</h4>
              {item.batches.length === 0 ? (
                <p className="text-text-gray">Nothing: it matched.</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {item.batches.map((b, i) => (
                    <li key={i} className="flex justify-between gap-2">
                      <span className="font-mono">{b.number}</span>
                      <span>
                        {fmt(b.before)} → {fmt(b.after)} {unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-text-gray">
                Counted {fmt(item.actual)} (stores {fmt(item.bulk)}, in use{' '}
                {fmt(item.wip)}
                {item.issued
                  ? `, less ${fmt(item.issued)} moved to in use`
                  : ''}
                ) against {fmt(item.expected)} expected (system{' '}
                {fmt(item.system)}
                {item.late
                  ? `, ${signed(item.late)} entered after the count`
                  : ''}
                ).
              </p>
            </section>
          ) : (
            <>
              <section className="flex flex-col gap-2">
                <h4 className="font-semibold">
                  Where it was counted{' '}
                  <span className="font-normal text-text-gray">
                    (last count {when(item.countedAt)})
                  </span>
                </h4>
                <ul className="flex flex-col gap-2">
                  {item.areas.map((a, i) => (
                    <li
                      key={i}
                      className="rounded-md border border-gray-border p-2"
                    >
                      <div className="flex justify-between gap-2 font-medium">
                        <span>
                          {a.area?.name || 'No area'}{' '}
                          <span className="text-xs font-normal text-text-gray">
                            {a.level === 'wip' ? 'in use' : 'stores'}
                          </span>
                        </span>
                        <span>
                          {fmt(a.quantity)} {unit}
                        </span>
                      </div>
                      <ul className="text-xs text-text-gray">
                        {a.lines.map((l, j) => (
                          <li key={j}>
                            {l.batch ? `${l.batch}: ` : ''}
                            {l.figure} · {l.countedBy?.name}
                            {l.staff ? ' (staff, approved)' : ''} ·{' '}
                            {when(l.countedAt)}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
                {Object.keys(item.rolled).length > 0 && (
                  <p className="text-xs text-text-gray">
                    Figures counted earlier were brought up to the last count:{' '}
                    {Object.entries(item.rolled)
                      .map(
                        ([kind, q]) =>
                          `${
                            {
                              purchased: 'bought',
                              transferIn: 'transferred in',
                              made: 'made',
                              transferOut: 'transferred out',
                              sold: 'sold',
                              converted: 'used in production',
                              disposed: 'wasted',
                            }[kind] || kind
                          } ${fmt(q)}`
                      )
                      .join(', ')}
                    .
                  </p>
                )}
                {item.replaced > 0 && (
                  <p className="text-xs text-text-gray">
                    {item.replaced} earlier figure
                    {item.replaced === 1 ? ' was' : 's were'} replaced by a
                    later count of the same place.
                  </p>
                )}
              </section>

              <section className="flex flex-col gap-1">
                <h4 className="font-semibold">How it moved</h4>
                <table className="no-freeze w-full max-w-md">
                  <tbody>
                    <MoveRow
                      strong
                      label={
                        m.fromLastCount
                          ? `After the last stock take (${when(m.from)})`
                          : `System on ${when(m.from)}`
                      }
                      value={m.opening}
                      unit={unit}
                    />
                    {MOVE_LINES.map(([k, label, comesIn]) => (
                      <MoveRow
                        key={k}
                        label={`${comesIn ? '+' : '−'} ${label}`}
                        value={m[k]}
                        unit={unit}
                        note={
                          m.lateIn?.[k]
                            ? `${fmt(m.lateIn[k])} of it entered after the count`
                            : null
                        }
                      />
                    ))}
                    <MoveRow
                      label="± Earlier corrections"
                      value={m.adjusted}
                      unit={unit}
                      sign={m.adjusted < 0 ? '−' : '+'}
                    />
                    <MoveRow
                      strong
                      label={`= Expected at the count (${when(item.countedAt)})`}
                      value={item.expected}
                      unit={unit}
                    />
                    <MoveRow
                      label={`Counted: stores ${fmt(item.bulk)} + in use ${fmt(item.wip)}${item.issued ? ` − moved ${fmt(item.issued)}` : ''}`}
                      value={item.actual}
                      unit={unit}
                    />
                    <tr className="font-semibold border-t border-gray-border">
                      <td className="py-1 pr-3">= Variance</td>
                      <td
                        className={`py-1 text-right whitespace-nowrap ${tone(item.variance)}`}
                      >
                        {signed(item.variance)} {unit} ({pctText(item.percent)})
                      </td>
                    </tr>
                  </tbody>
                </table>
                {Math.abs(item.late) > EPS && (
                  <p className="text-xs text-text-gray">
                    The books said {fmt(item.system)} {unit} at the count;{' '}
                    {signed(item.late)} entered after it is ticked as before it.
                  </p>
                )}
                {Object.keys(m.leftOut || {}).length > 0 && (
                  <p className="text-xs text-text-gray rounded-md border border-gray-border p-2">
                    <b>Left out:</b> {kindsText(m.leftOut)} {unit}, entered
                    after the count and unticked (taken as after it). If it
                    happened before the count, tick it in the activity below.
                  </p>
                )}
                {m.withPending !== null && m.withPending !== undefined && (
                  <div className="rounded-md border border-amber-300 bg-amber-50 p-2 flex flex-col gap-1">
                    <h5 className="font-semibold text-amber-900">
                      With what is waiting for approval
                    </h5>
                    <table className="no-freeze w-full max-w-md">
                      <tbody>
                        <MoveRow
                          label="Expected at the count"
                          value={item.expected}
                          unit={unit}
                        />
                        {MOVE_LINES.map(([k, label, comesIn]) => (
                          <MoveRow
                            key={k}
                            label={`${comesIn ? '+' : '−'} ${label} (waiting)`}
                            value={m.pending?.[k] || 0}
                            unit={unit}
                          />
                        ))}
                        <MoveRow
                          strong
                          label="= Expected once approved"
                          value={m.withPending}
                          unit={unit}
                        />
                        <tr className="font-semibold">
                          <td className="py-1 pr-3">Variance once approved</td>
                          <td
                            className={`py-1 text-right whitespace-nowrap ${tone(m.withPendingVariance)}`}
                          >
                            {signed(m.withPendingVariance)} {unit} (
                            {pctText(m.withPendingPercent)})
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    <p className="text-xs text-amber-900">
                      Waiting entries are not on the books yet. They are added
                      here so you can see the variance once they are approved
                      (or received); a rejected one drops out. Approve or reject
                      them in the activity below before posting.
                    </p>
                  </div>
                )}
              </section>

              <section className="rounded-lg bg-blue-50 p-3 flex flex-col gap-2">
                <h4 className="font-semibold">Variance outcome</h4>
                <table className="no-freeze w-full max-w-md">
                  <tbody>
                    <tr>
                      <td className="py-0.5 pr-3">
                        Used by the recipes (sales and production) since{' '}
                        {when(m.from)}
                      </td>
                      <td className="py-0.5 text-right whitespace-nowrap">
                        {fmt(item.recipeUsed)} {unit}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-3">Used by the count</td>
                      <td className="py-0.5 text-right whitespace-nowrap">
                        {fmt(item.countUsed)} {unit}
                      </td>
                    </tr>
                    <tr className="font-semibold border-t border-blue-200">
                      <td className="py-0.5 pr-3">Variance</td>
                      <td
                        className={`py-0.5 text-right whitespace-nowrap ${tone(item.variance)}`}
                      >
                        {signed(item.variance)} {unit}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <p className="text-xs text-text-gray">
                  {!diff
                    ? 'No variance: the count matches what the recipes used.'
                    : item.variance < 0
                      ? `Short: ${fmt(Math.abs(item.variance))} ${unit} more went than the recipes account for (${money(item.value)}).`
                      : `Over: ${fmt(item.variance)} ${unit} less went than the recipes say (${money(item.value)}).`}
                </p>
              </section>

              <Decision
                key={`${item.reason}|${item.investigate}|${item.issued}|${item.issuedReason}`}
                item={item}
                reasonPercent={reasonPercent}
                busy={busy}
                onSave={onSave}
              />
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={recount}
                  onChange={(e) => onRecount(e.target.checked)}
                />
                <FaRedo className="text-brand-blue" /> Recount this
              </label>
            </>
          )}
        </div>
      )}
    </li>
  );
};

const StockTakeReview = ({ id, backLink, initialSheet = null, onChanged }) => {
  const [review, setReview] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);
  const [recount, setRecount] = useState([]);
  const [action, setAction] = useState(null); // 'post' | 'recount' | 'cancel'
  const [note, setNote] = useState('');
  const [sheetsVersion, setSheetsVersion] = useState(0);

  useEffect(() => {
    let live = true;
    fetchReviewService(id).then((r) => {
      if (!live) return;
      if (r.error) setLoadError(r.error);
      else setReview(r.data);
    });
    return () => {
      live = false;
    };
  }, [id]);

  // "Refresh": compute it again (new sales and entries, approvals, staff counts)
  const refresh = useCallback(async () => {
    setRefreshing(true);
    const r = await fetchReviewService(id);
    setRefreshing(false);
    if (r.error) setNotice({ error: true, text: r.error });
    else {
      setReview(r.data);
      setSheetsVersion((v) => v + 1);
    }
  }, [id]);

  const money = useCallback(
    (v) => formatMoney(v, review?.currency),
    [review?.currency]
  );

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (review?.items || []).filter((i) => {
      if (term && !i.material.name.toLowerCase().includes(term)) return false;
      if (filter === 'diff') return Math.abs(i.variance) > EPS;
      if (filter === 'reason') return i.needsReason && !i.reason;
      if (filter === 'investigate') return i.investigate;
      return true;
    });
  }, [review, filter, search]);

  if (loadError) {
    return (
      <div className="p-4 flex flex-col gap-3">
        <Link href={backLink} className="text-sm text-brand-blue self-start">
          <FaArrowLeft className="inline" /> Back
        </Link>
        <ErrorInterface error={loadError} />
      </div>
    );
  }
  if (!review) return <Spinner />;

  const take = review.stockTake;
  const posted = review.posted;
  const s = review.summary || {};

  const run = async (call, after) => {
    setBusy(true);
    setNotice(null);
    const r = await call();
    setBusy(false);
    if (r.error) {
      setNotice({ error: true, text: r.error });
      if (r.refresh) refresh();
      return false;
    }
    if (r.message) setNotice({ error: false, text: r.message });
    after?.(r);
    return true;
  };
  const saveItem = (material, body) =>
    run(
      () => saveReviewItemService(id, material, body),
      (r) => setReview(r.data)
    );
  const decide = (key, include) =>
    run(
      () => decideLateService(id, key, include),
      (r) => setReview(r.data)
    );
  const decideWaiting = (row, approve, note) =>
    run(
      () =>
        decideWaitingService(id, {
          kind: row.kind,
          record: row.ref,
          approve,
          note,
        }),
      (r) => setReview(r.data)
    );
  // a transfer coming here: accepted or disputed on the transfer, then the review is asked again
  const decideTransfer = (row, verb, note) =>
    run(
      () =>
        verb === 'accept'
          ? acceptTransferService(row.ref)
          : disputeTransferService(row.ref, { reason: note }),
      () => {
        setNotice({
          error: false,
          text:
            verb === 'accept'
              ? `${row.label} received. Tick it below if it was here when counted.`
              : `${row.label} disputed: the sending branch is told.`,
        });
        refresh();
      }
    );
  const lateKeys = (review.activity || [])
    .filter((a) => a.late)
    .map((a) => a.key);
  const backToCounting = (r) => {
    setAction(null);
    onChanged?.(r);
  };

  const waiting = review.sheets?.waiting || 0;
  return (
    <div className="min-h-full bg-background-1 flex flex-col">
      <div className="sticky top-0 z-40 bg-white shadow-sm px-3 md:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={backLink}
            aria-label="Back to stock takes"
            className="p-2 text-brand-blue"
          >
            <FaArrowLeft />
          </Link>
          <div className="min-w-0">
            <h1 className="font-semibold text-text-black truncate">
              {take.number} · {take.branch.name}
            </h1>
            <p className="text-[11px] text-text-gray">
              {posted
                ? `Posted${take.postedBy ? ` by ${take.postedBy.name}` : ''} ${when(take.postedAt)}`
                : `Review · counting finished${take.countingDoneBy ? ` by ${take.countingDoneBy.name}` : ''} ${when(take.countingDoneAt)}`}
            </p>
          </div>
        </div>
        {!posted && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-text-gray">
              Checked {clock(review.checkedAt)}
            </span>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="h-9 px-3 rounded-md border border-brand-blue text-brand-blue text-sm flex items-center gap-2 disabled:opacity-50"
            >
              <FaSyncAlt className={refreshing ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 p-2 md:p-4 text-text-black">
        {!posted && review.blockers.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 flex gap-2">
            <FaExclamationTriangle className="mt-0.5 shrink-0" />
            <ul className="flex flex-col gap-1">
              {review.blockers.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          </div>
        )}
        {notice && (
          <p
            role="status"
            className={`text-sm ${notice.error ? 'text-error' : 'text-green-700'}`}
          >
            {notice.text}
          </p>
        )}

        {!posted && (waiting > 0 || review.sheets?.open > 0) && (
          <StaffCounts
            id={id}
            materials={[]}
            version={sheetsVersion}
            initialSheet={initialSheet}
          />
        )}
        {!posted && review.sheets?.open > 0 && (
          <p className="text-xs text-text-gray">
            {review.sheets.open} staff count
            {review.sheets.open === 1 ? ' has' : 's have'} not been sent for
            approval; {review.sheets.open === 1 ? 'it does' : 'they do'} not
            count.
          </p>
        )}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <Kpi
            label="Counted"
            value={`${s.counted || 0}${review.notCounted ? ` of ${(s.counted || 0) + review.notCounted.length}` : ''}`}
          />
          <Kpi label="Differences" value={s.changed || 0} />
          <Kpi label="Short" value={money(s.short)} className="text-red-700" />
          <Kpi label="Over" value={money(s.over)} className="text-green-700" />
          <Kpi label="Net" value={money(s.net)} className={tone(s.net)} />
        </div>

        {!posted && (
          <ReviewActivity
            activity={review.activity || []}
            total={review.activityTotal || 0}
            busy={busy}
            onLate={decide}
            onWaiting={decideWaiting}
            onTransfer={decideTransfer}
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex rounded-md border border-gray-border overflow-hidden text-xs bg-white"
            role="group"
            aria-label="Show"
          >
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                aria-pressed={filter === f.value}
                className={`h-9 px-3 ${filter === f.value ? 'bg-brand-blue text-white' : ''}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <span className="relative flex-1 min-w-[10rem]">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-gray text-xs" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a material"
              aria-label="Find a material"
              className="w-full h-9 rounded-md border border-gray-border pl-8 pr-2 text-sm bg-white"
            />
          </span>
        </div>

        {shown.length === 0 ? (
          <div className="bg-white rounded-xl p-6 text-sm text-text-gray text-center">
            Nothing here.
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {shown.map((item) => (
              <ReviewItem
                key={item.material._id}
                item={item}
                open={openId === item.material._id}
                onToggle={() =>
                  setOpenId((o) =>
                    o === item.material._id ? null : item.material._id
                  )
                }
                posted={posted}
                money={money}
                reasonPercent={review.reasonPercent}
                busy={busy}
                onSave={(body) => saveItem(item.material._id, body)}
                recount={recount.includes(item.material._id)}
                onRecount={(on) =>
                  setRecount((list) =>
                    on
                      ? [...list, item.material._id]
                      : list.filter((x) => x !== item.material._id)
                  )
                }
              />
            ))}
          </ul>
        )}

        {!posted && review.notCounted?.length > 0 && (
          <details className="bg-white rounded-xl border border-gray-border p-3 text-sm">
            <summary className="cursor-pointer font-semibold">
              Not counted: {review.notCounted.length}
            </summary>
            <p className="text-xs text-text-gray mt-1">
              These are left as they are on the system.
            </p>
            <p className="mt-1 capitalize text-text-gray">
              {review.notCounted.map((m) => m.name).join(', ')}
            </p>
          </details>
        )}
      </div>

      {!posted && (
        <div className="sticky bottom-0 z-30 bg-white border-t border-gray-border px-3 md:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
          <span className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(() => reopenCountingService(id), backToCounting)
              }
              className="h-10 px-3 rounded-md border border-brand-blue text-brand-blue text-sm"
            >
              Reopen counting
            </button>
            <button
              type="button"
              onClick={() => setAction('cancel')}
              className="h-10 px-3 rounded-md border border-red-300 text-red-700 text-sm"
            >
              Cancel stock take
            </button>
          </span>
          <span className="flex flex-wrap gap-2">
            {recount.length > 0 && (
              <button
                type="button"
                onClick={() => setAction('recount')}
                className="h-10 px-3 rounded-md bg-brand-blue text-white text-sm flex items-center gap-2"
              >
                <FaRedo /> Send {recount.length} for recount
              </button>
            )}
            <button
              type="button"
              disabled={!review.canPost || busy}
              onClick={() => setAction('post')}
              title={review.canPost ? undefined : review.blockers.join(' ')}
              className="h-10 px-4 rounded-md bg-brand-green text-white text-sm disabled:opacity-40"
            >
              Post stock take
            </button>
          </span>
        </div>
      )}

      {action && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4"
          onClick={() => setAction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl w-full max-w-md p-4 flex flex-col gap-3 text-text-black"
          >
            {action === 'post' ? (
              <>
                <h2 className="font-semibold">Post {take.number}?</h2>
                <p className="text-sm">
                  The stock of {s.changed || 0} material
                  {s.changed === 1 ? '' : 's'} is corrected to the count now, at
                  batch cost: short {money(s.short)}, over {money(s.over)}, net{' '}
                  {money(s.net)}.
                  {lateKeys.length > 0
                    ? ` ${review.activity.filter((x) => x.late && x.include).length} of ${lateKeys.length} entries made after the count are taken as before it.`
                    : ''}{' '}
                  This cannot be undone.
                </p>
              </>
            ) : action === 'recount' ? (
              <>
                <h2 className="font-semibold">
                  Send {recount.length} for recount?
                </h2>
                <p className="text-sm">
                  The stock take goes back to counting, with these marked to
                  count again. Staff counts with any of them on go back to their
                  counters to recount (they count again once sent and approved).
                  Finish counting to review it again.
                </p>
                <input
                  value={note}
                  maxLength={500}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Note for the counters (optional)"
                  className="h-10 rounded-md border border-gray-border px-2 text-sm"
                />
              </>
            ) : (
              <>
                <h2 className="font-semibold">Cancel this stock take?</h2>
                <p className="text-sm">
                  The figures are kept but nothing is posted.
                </p>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="Why?"
                  className="rounded-md border border-gray-border p-2 text-sm"
                />
              </>
            )}
            {notice?.error && (
              <p className="text-sm text-error">{notice.text}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAction(null)}
                className="h-9 px-3 text-sm text-text-gray hover:underline"
              >
                Back
              </button>
              {action === 'post' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => postStockTakeService(id, lateKeys),
                      (r) => {
                        setAction(null);
                        setReview(r.data);
                        setOpenId(null);
                      }
                    )
                  }
                  className="h-9 px-4 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
                >
                  {busy ? 'Posting…' : 'Post'}
                </button>
              ) : action === 'recount' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () =>
                        sendForRecountService(
                          id,
                          recount,
                          note.trim() || undefined
                        ),
                      backToCounting
                    )
                  }
                  className="h-9 px-4 rounded-md bg-brand-blue text-white text-sm disabled:opacity-50"
                >
                  {busy ? 'Sending…' : 'Send for recount'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !note.trim()}
                  onClick={() =>
                    run(
                      () => cancelStockTakeService(id, note.trim()),
                      backToCounting
                    )
                  }
                  className="h-9 px-4 rounded-md bg-error text-white text-sm disabled:opacity-50"
                >
                  {busy ? 'Cancelling…' : 'Cancel stock take'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StockTakeReview;
