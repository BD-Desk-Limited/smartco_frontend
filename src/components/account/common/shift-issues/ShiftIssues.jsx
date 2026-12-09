'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaChevronDown, FaChevronUp, FaPlus, FaTimes } from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import {
  confirmIssuesService,
  fetchIssueOptionsService,
  fetchShiftIssuesService,
  giveStockService,
  returnStockService,
  issueActionService,
  requestStockService,
} from '@/services/shiftServices';
import MessageThread from '../messages/MessageThread';
import MentionInput from '../messages/MentionInput';

/*
  Stock issues on a shift: stock moved from the bulk store to the work station (a sandbox: nothing
  is posted). The till's My Shift panel and My shifts both use it; what each person may do comes
  from the server (issue.can).
    Returns: stock back to the store (one staff member + one manager / admin; whoever starts it, the
  other signs). Tabs (mock-up, plus Returns): Stock issue (given out: confirm / dispute, Accept all), Pending (asked for:
    issue / reject, or remove your own), Rejected (who and why), Disputed (Open / Resolved: the
    conversation, with @tags; issuers close it with the quantity agreed, either side re-opens it).
    Request stock   staff on the shift
    Give stock      managers, admins and the shift's store-keepers (to someone else on the shift)
  focus: an issue id to open (a notification link); onChanged: after any change (refresh counts).
*/
const TABS = [
  { key: 'pending', label: 'Pending', statuses: ['pending'] },
  {
    key: 'issued',
    label: 'Stock issue',
    statuses: ['issued', 'confirmed', 'withdrawn'],
  },
  { key: 'rejected', label: 'Rejected', statuses: ['rejected', 'removed'] },
  { key: 'disputed', label: 'Disputed', statuses: ['disputed', 'resolved'] },
  {
    key: 'returns',
    label: 'Returns',
    statuses: ['issued', 'confirmed', 'withdrawn', 'disputed', 'resolved'],
  },
];
// returns (back to the store) have their own tab; the others are stock going out
const inTab = (issue, key) =>
  key === 'returns'
    ? issue.direction === 'back'
    : issue.direction !== 'back' &&
      TABS.find((t) => t.key === key).statuses.includes(issue.status);
const tabOfIssue = (issue) =>
  issue.direction === 'back' ? 'returns' : tabOf(issue.status);
const tabOf = (status) =>
  TABS.find((t) => t.statuses.includes(status))?.key || 'issued';
const STATUS = {
  pending: ['Waiting', 'bg-amber-100 text-amber-800'],
  issued: ['To confirm', 'bg-blue-100 text-brand-blue'],
  confirmed: ['Confirmed', 'bg-green-100 text-green-800'],
  withdrawn: ['Taken back', 'bg-gray-200 text-text-gray'],
  rejected: ['Rejected', 'bg-red-100 text-red-800'],
  removed: ['Removed', 'bg-gray-200 text-text-gray'],
  disputed: ['Disputed', 'bg-red-100 text-red-800'],
  resolved: ['Resolved', 'bg-green-100 text-green-800'],
};
const STEPS = {
  requested: 'asked for it',
  issued: 'issued it',
  rejected: 'rejected it',
  removed: 'removed it',
  withdrawn: 'took it back',
  confirmed: 'confirmed it',
  disputed: 'disputed it',
  resolved: 'closed the dispute',
  reopened: 're-opened the dispute',
  returned: 'returned it to the store',
};
const num = (n) =>
  Number(n ?? 0).toLocaleString(undefined, { maximumFractionDigits: 3 });
const when = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
const input =
  'h-9 rounded-md border border-gray-border px-2 text-sm bg-white text-text-black';
const btn = 'h-9 px-3 rounded-md text-sm font-semibold disabled:opacity-50';

/* ---------- request (staff) and give (issuers) ---------- */

export const useMaterials = (shiftId, wanted) => {
  const [state, setState] = useState({ key: null, list: [] });
  useEffect(() => {
    if (!wanted || state.key === shiftId) return undefined;
    let live = true;
    fetchIssueOptionsService(shiftId).then((r) => {
      if (live && r.data) setState({ key: shiftId, list: r.data.materials });
    });
    return () => {
      live = false;
    };
  }, [shiftId, wanted, state.key]);
  return state.key === shiftId ? state.list : [];
};

export const MaterialPicker = ({ materials, value, onChange }) => {
  const [term, setTerm] = useState('');
  const chosen = materials.find((m) => m._id === value);
  const list = useMemo(() => {
    const t = term.trim().toLowerCase();
    return materials
      .filter((m) => !t || m.name.toLowerCase().includes(t))
      .slice(0, 8);
  }, [materials, term]);
  if (chosen) {
    return (
      <div className="flex items-center gap-2 h-9 rounded-md border border-gray-border bg-white text-text-black px-2 text-sm">
        <span className="flex-1 truncate">
          {chosen.name}{' '}
          {chosen.unit && (
            <span className="text-text-gray">({chosen.unit})</span>
          )}
        </span>
        <button type="button" aria-label="Change" onClick={() => onChange('')}>
          <FaTimes className="text-text-gray" />
        </button>
      </div>
    );
  }
  return (
    <div className="relative">
      <input
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        placeholder="Search material"
        aria-label="Search material"
        className={`${input} w-full`}
      />
      {term && (
        <ul className="absolute z-10 mt-1 w-full max-h-56 overflow-y-auto rounded-md border border-gray-border bg-white text-text-black shadow">
          {list.length ? (
            list.map((m) => (
              <li key={m._id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(m._id);
                    setTerm('');
                  }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50"
                >
                  {m.name}{' '}
                  {m.unit && <span className="text-text-gray">({m.unit})</span>}
                </button>
              </li>
            ))
          ) : (
            <li className="px-3 py-2 text-sm text-text-gray">No match</li>
          )}
        </ul>
      )}
    </div>
  );
};

const RequestForm = ({ shiftId, onDone }) => {
  const materials = useMaterials(shiftId, true);
  const [form, setForm] = useState({ material: '', quantity: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const unit = materials.find((m) => m._id === form.material)?.unit;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await requestStockService(shiftId, {
      ...form,
      quantity: Number(form.quantity),
    });
    setBusy(false);
    if (r.error) return setMsg({ error: true, text: r.error });
    setForm({ material: '', quantity: '', note: '' });
    setMsg({ error: false, text: r.message });
    onDone();
  };
  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-2 rounded-lg bg-white text-text-black p-3"
    >
      <p className="text-sm font-semibold">Make stock request</p>
      <MaterialPicker
        materials={materials}
        value={form.material}
        onChange={(material) => setForm({ ...form, material })}
      />
      <div className="flex gap-2">
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="any"
          value={form.quantity}
          onChange={(e) => setForm({ ...form, quantity: e.target.value })}
          placeholder={`Quantity${unit ? ` (${unit})` : ''}`}
          aria-label="Quantity"
          className={`${input} w-32`}
        />
        <input
          value={form.note}
          maxLength={300}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          placeholder="Note (optional)"
          aria-label="Note"
          className={`${input} flex-1 min-w-0`}
        />
      </div>
      {msg && (
        <p
          className={`text-xs ${msg.error ? 'text-red-600' : 'text-green-700'}`}
        >
          {msg.text}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || !form.material || !(Number(form.quantity) > 0)}
        className={`${btn} bg-brand-blue text-white`}
      >
        Request
      </button>
    </form>
  );
};

/*
  Give stock without a request (a store-keeper or manager), to someone else on the shift.
  initial: [{ material, quantity }] (e.g. from a purchase); source: { kind, id }
*/
/*
  mode give: to someone else on the shift. mode return: back to the store, from what the person
  holds (staff), or from someone on the shift (pickHolder: a manager or admin taking it back).
*/
export const GiveForm = ({
  shiftId,
  members,
  meId,
  initial,
  source,
  onDone,
  mode = 'give',
  pickHolder = false,
}) => {
  const materials = useMaterials(shiftId, true);
  const others = members.filter((m) => m._id !== meId);
  const returning = mode === 'return';
  const needsPerson = !returning || pickHolder;
  const [receiver, setReceiver] = useState('');
  const [lines, setLines] = useState(
    initial?.length ? initial : [{ material: '', quantity: '' }]
  );
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const ready = lines.filter((l) => l.material && Number(l.quantity) > 0);
  const setLine = (i, patch) =>
    setLines(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const items = ready.map((l) => ({
      material: l.material,
      quantity: Number(l.quantity),
    }));
    const r = returning
      ? await returnStockService(shiftId, {
          items,
          note,
          ...(pickHolder ? { holder: receiver } : {}),
        })
      : await giveStockService(shiftId, {
          receiver,
          items,
          note,
          ...(source ? { source } : {}),
        });
    setBusy(false);
    if (r.error) return setMsg({ error: true, text: r.error });
    setMsg({ error: false, text: r.message });
    setLines([{ material: '', quantity: '' }]);
    setNote('');
    onDone?.(r);
  };
  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-2 rounded-lg bg-white text-text-black p-3"
    >
      <p className="text-sm font-semibold">
        {returning
          ? 'Return stock to the store'
          : 'Issue stock to the work station'}
      </p>
      {returning && (
        <p className="text-xs text-text-gray">
          {pickHolder
            ? 'Take stock back from someone on the shift: they sign it over.'
            : 'What goes back from your station: a manager signs it in.'}
        </p>
      )}
      {needsPerson && (
        <select
          value={receiver}
          onChange={(e) => setReceiver(e.target.value)}
          aria-label={returning ? 'Who hands it back' : 'Who receives it'}
          className={input}
        >
          <option value="">
            {returning ? 'Who hands it back?' : 'Who receives it?'}
          </option>
          {others.map((m) => (
            <option key={m._id} value={m._id}>
              {m.name} ({m.position})
            </option>
          ))}
        </select>
      )}
      {lines.map((l, i) => {
        const unit = materials.find((m) => m._id === l.material)?.unit;
        return (
          <div key={i} className="flex gap-2 items-start">
            <div className="flex-1 min-w-0">
              <MaterialPicker
                materials={materials}
                value={l.material}
                onChange={(material) => setLine(i, { material })}
              />
            </div>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={l.quantity}
              onChange={(e) => setLine(i, { quantity: e.target.value })}
              placeholder={unit || 'Qty'}
              aria-label="Quantity"
              className={`${input} w-24`}
            />
            {lines.length > 1 && (
              <button
                type="button"
                aria-label="Remove line"
                onClick={() => setLines(lines.filter((_, j) => j !== i))}
                className="h-9 px-2"
              >
                <FaTimes className="text-text-gray" />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => setLines([...lines, { material: '', quantity: '' }])}
        className="self-start text-sm text-brand-blue flex items-center gap-1"
      >
        <FaPlus /> Add material
      </button>
      <input
        value={note}
        maxLength={300}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Note (optional)"
        aria-label="Note"
        className={input}
      />
      {needsPerson && !others.length && (
        <p className="text-xs text-text-gray">
          Nobody else is on this shift to receive it.
        </p>
      )}
      {msg && (
        <p
          className={`text-xs ${msg.error ? 'text-red-600' : 'text-green-700'}`}
        >
          {msg.text}
        </p>
      )}
      <button
        type="submit"
        disabled={busy || (needsPerson && !receiver) || !ready.length}
        className={`${btn} bg-brand-blue text-white`}
      >
        {returning ? 'Return' : 'Issue'}{' '}
        {ready.length ? `${ready.length} item(s)` : ''}
      </button>
    </form>
  );
};

/* ---------- one issue ---------- */

const IssueCard = ({ issue, people, open, onToggle, onChanged, dark }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [qty, setQty] = useState(String(issue.quantity));
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState(null); // reject | dispute | resolve | reopen
  const [received, setReceived] = useState('');
  const [agreed, setAgreed] = useState(
    String(issue.agreedQuantity ?? issue.issuedQuantity ?? issue.quantity)
  );
  const back = issue.direction === 'back';
  const [label, cls] =
    back && issue.status === 'issued'
      ? ['To sign', 'bg-blue-100 text-brand-blue']
      : back && issue.status === 'confirmed'
        ? ['In the store', 'bg-green-100 text-green-800']
        : STATUS[issue.status] || [issue.status, ''];
  const { can } = issue;
  const unit = issue.material.unit;

  const act = async (action, body) => {
    setBusy(true);
    setError(null);
    const r =
      action === 'confirm'
        ? await confirmIssuesService([issue._id])
        : await issueActionService(issue._id, action, body);
    setBusy(false);
    if (r.error) {
      setError(r.error);
      return false;
    }
    setMode(null);
    onChanged();
    return true;
  };
  const read = useCallback(
    () => issueActionService(issue._id, 'read'),
    [issue._id]
  );

  const figures = [
    `${back ? 'Back to store' : issue.kind === 'request' ? 'Asked' : 'Given'} ${num(issue.quantity)} ${unit}`,
    issue.issuedQuantity != null && issue.kind === 'request'
      ? `issued ${num(issue.issuedQuantity)}`
      : '',
    issue.agreedQuantity != null ? `agreed ${num(issue.agreedQuantity)}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li
      className={`rounded-lg bg-white text-text-black shadow-sm border ${issue.unread ? 'border-red-300' : 'border-gray-border'}`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="w-full text-left px-3 py-2 flex items-start gap-2"
      >
        <span className="flex-1 min-w-0">
          <span className="font-semibold text-sm block truncate">
            {issue.material.name}
          </span>
          <span className="text-xs text-text-gray block">{figures}</span>
          <span className="text-[11px] text-text-gray block">
            {issue.kind === 'request'
              ? `${issue.requestedBy?.name || 'Someone'} · ${when(issue.createdAt)}`
              : `${issue.issuedBy?.name || 'Someone'} → ${issue.receiver?.name || ''} · ${when(issue.createdAt)}`}
            {issue.source?.kind && ` · from a ${issue.source.kind}`}
          </span>
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}
        >
          {label}
        </span>
        {issue.unread > 0 && (
          <span className="min-w-5 h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
            {issue.unread}
          </span>
        )}
        {open ? (
          <FaChevronUp className="mt-1 text-text-gray" />
        ) : (
          <FaChevronDown className="mt-1 text-text-gray" />
        )}
      </button>

      {/* quick actions, visible without opening */}
      {(can.confirm || can.issue || can.remove) && !mode && (
        <div className="flex flex-wrap gap-2 px-3 pb-2">
          {can.issue && (
            <>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                aria-label="Quantity to issue"
                className={`${input} w-24`}
              />
              <button
                type="button"
                disabled={busy || !(Number(qty) > 0)}
                onClick={() => act('issue', { quantity: Number(qty) })}
                className={`${btn} bg-brand-green text-white`}
              >
                Issue
              </button>
            </>
          )}
          {can.reject && (
            <button
              type="button"
              onClick={() => setMode('reject')}
              className={`${btn} border border-red-300 text-red-700`}
            >
              Reject
            </button>
          )}
          {can.confirm && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act('confirm')}
              className={`${btn} bg-brand-green text-white`}
            >
              Confirm
            </button>
          )}
          {can.dispute && (
            <button
              type="button"
              onClick={() => setMode('dispute')}
              className={`${btn} border border-red-300 text-red-700`}
            >
              Dispute
            </button>
          )}
          {can.remove && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act('remove')}
              className={`${btn} border border-gray-border`}
            >
              Remove
            </button>
          )}
        </div>
      )}

      {mode === 'reject' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act('reject', { reason });
          }}
          className="flex gap-2 px-3 pb-2"
        >
          <input
            value={reason}
            autoFocus
            maxLength={300}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why is it rejected?"
            aria-label="Reason"
            className={`${input} flex-1 min-w-0`}
          />
          <button
            type="submit"
            disabled={busy || !reason.trim()}
            className={`${btn} bg-red-600 text-white`}
          >
            Reject
          </button>
          <button type="button" onClick={() => setMode(null)} className={btn}>
            Cancel
          </button>
        </form>
      )}

      {mode === 'dispute' && (
        <div className="flex flex-col gap-2 px-3 pb-2">
          <p className="text-xs text-text-gray">
            Issued {num(issue.issuedQuantity)} {unit}. What did you get, and
            what is wrong? Tag people with @.
          </p>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={received}
            onChange={(e) => setReceived(e.target.value)}
            placeholder={`Received (${unit || 'quantity'})`}
            aria-label="Quantity received"
            className={`${input} w-40`}
          />
          <MentionInput
            people={people}
            busy={busy}
            dark={dark}
            placeholder="What is wrong? @ to tag someone"
            onSend={(note, mentions) =>
              act('dispute', {
                note,
                mentions,
                received: received === '' ? undefined : Number(received),
              })
            }
          />
          <button
            type="button"
            onClick={() => setMode(null)}
            className={`${btn} self-start`}
          >
            Cancel
          </button>
        </div>
      )}

      {error && <p className="px-3 pb-2 text-xs text-red-600">{error}</p>}

      {open && (
        <div className="flex flex-col gap-2 px-3 pb-3">
          {issue.status === 'rejected' && (
            <p className="text-sm text-red-700">
              Rejected by {issue.rejectedBy?.name || 'a manager'}:{' '}
              {issue.rejectReason}
            </p>
          )}
          <MessageThread
            trail={issue.trail}
            steps={STEPS}
            people={people}
            unread={issue.unread}
            onOpen={read}
            busy={busy}
            dark={dark}
            onSend={(note, mentions) => act('messages', { note, mentions })}
          />
          <div className="flex flex-wrap gap-2">
            {can.withdraw && (
              <button
                type="button"
                disabled={busy}
                onClick={() => act('withdraw')}
                className={`${btn} border border-gray-border`}
              >
                Take back
              </button>
            )}
            {can.resolve && mode !== 'resolve' && (
              <button
                type="button"
                onClick={() => setMode('resolve')}
                className={`${btn} bg-brand-green text-white`}
              >
                Close dispute
              </button>
            )}
            {can.reopen && mode !== 'reopen' && (
              <button
                type="button"
                onClick={() => setMode('reopen')}
                className={`${btn} border border-red-300 text-red-700`}
              >
                Re-open
              </button>
            )}
          </div>
          {mode === 'resolve' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act('resolve', {
                  agreedQuantity: Number(agreed),
                  note: reason,
                });
              }}
              className="flex flex-wrap gap-2"
            >
              <label className="text-xs text-text-gray flex items-center gap-1">
                Agreed
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={agreed}
                  onChange={(e) => setAgreed(e.target.value)}
                  aria-label="Quantity agreed"
                  className={`${input} w-24`}
                />
                {unit}
              </label>
              <input
                value={reason}
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Note (optional)"
                aria-label="Note"
                className={`${input} flex-1 min-w-0`}
              />
              <button
                type="submit"
                disabled={busy || agreed === ''}
                className={`${btn} bg-brand-green text-white`}
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => setMode(null)}
                className={btn}
              >
                Cancel
              </button>
            </form>
          )}
          {mode === 'reopen' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                act('reopen', { note: reason });
              }}
              className="flex gap-2"
            >
              <input
                value={reason}
                autoFocus
                maxLength={300}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Why re-open it?"
                aria-label="Reason"
                className={`${input} flex-1 min-w-0`}
              />
              <button
                type="submit"
                disabled={busy || !reason.trim()}
                className={`${btn} bg-red-600 text-white`}
              >
                Re-open
              </button>
              <button
                type="button"
                onClick={() => setMode(null)}
                className={btn}
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      )}
    </li>
  );
};

/* ---------- the list ---------- */

const ShiftIssues = ({
  shiftId,
  focus = null,
  onChanged,
  dark = false,
  refreshKey,
}) => {
  const { user } = useAuth();
  const [data, setData] = useState({ key: null, value: null, error: null });
  const [tab, setTab] = useState(null);
  const [disputeView, setDisputeView] = useState('open');
  const [openId, setOpenId] = useState(focus);
  const [form, setForm] = useState(null); // request | give
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!shiftId) return undefined;
    let live = true;
    fetchShiftIssuesService(shiftId).then((r) => {
      if (!live) return;
      setData({ key: shiftId, value: r.data || null, error: r.error || null });
    });
    return () => {
      live = false;
    };
  }, [shiftId, tick, refreshKey]);

  const changed = useCallback(() => {
    setTick((t) => t + 1);
    onChanged?.();
  }, [onChanged]);

  const value = data.key === shiftId ? data.value : null;
  const issues = useMemo(() => value?.issues || [], [value]);
  const focused = issues.find((i) => i._id === focus);
  const current = tab || (focused ? tabOfIssue(focused) : 'issued');
  const role = value?.role || {};

  if (data.key === shiftId && data.error) {
    return <p className="text-sm text-red-600">{data.error}</p>;
  }
  if (!value)
    return <p className="text-sm opacity-70">Loading stock issues…</p>;

  const counts = Object.fromEntries(
    TABS.map((t) => [
      t.key,
      issues.filter(
        (i) =>
          inTab(i, t.key) &&
          (i.can.confirm || i.can.issue || i.status === 'disputed' || i.unread)
      ).length,
    ])
  );
  const shown = issues.filter((i) => {
    if (!inTab(i, current)) return false;
    if (current === 'disputed') {
      return disputeView === 'open'
        ? i.status === 'disputed'
        : i.status === 'resolved';
    }
    return true;
  });
  const toConfirm = shown.filter((i) => i.can.confirm);

  return (
    <div className="flex flex-col gap-3">
      {role.shiftOpen && (
        <div className="flex flex-wrap gap-2">
          {role.member && (
            <button
              type="button"
              onClick={() => setForm(form === 'request' ? null : 'request')}
              className={`${btn} ${form === 'request' ? 'bg-brand-blue text-white' : 'bg-white text-brand-blue border border-brand-blue'}`}
            >
              Request stock
            </button>
          )}
          {role.issuer && (
            <button
              type="button"
              onClick={() => setForm(form === 'give' ? null : 'give')}
              className={`${btn} ${form === 'give' ? 'bg-brand-blue text-white' : 'bg-white text-brand-blue border border-brand-blue'}`}
            >
              Issue stock
            </button>
          )}
          {(role.member || role.manager) && (
            <button
              type="button"
              onClick={() => setForm(form === 'return' ? null : 'return')}
              className={`${btn} ${form === 'return' ? 'bg-brand-blue text-white' : 'bg-white text-brand-blue border border-brand-blue'}`}
            >
              Return to store
            </button>
          )}
        </div>
      )}
      {form === 'request' && <RequestForm shiftId={shiftId} onDone={changed} />}
      {form === 'return' && (
        <GiveForm
          key="return"
          mode="return"
          pickHolder={Boolean(role.manager)}
          shiftId={shiftId}
          members={value.members}
          meId={user?._id ? String(user._id) : null}
          onDone={() => {
            setTab('returns');
            changed();
          }}
        />
      )}
      {form === 'give' && (
        <GiveForm
          key="give"
          shiftId={shiftId}
          members={value.members}
          meId={user?._id ? String(user._id) : null}
          onDone={changed}
        />
      )}

      <nav
        aria-label="Stock issues"
        className="flex gap-1 overflow-x-auto no-scrollbar"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            aria-current={current === t.key ? 'page' : undefined}
            className={`relative h-9 px-3 rounded-full text-xs font-semibold whitespace-nowrap ${
              current === t.key
                ? 'bg-brand-blue text-white'
                : 'bg-white text-text-black border border-gray-border'
            }`}
          >
            {t.label}
            {counts[t.key] > 0 && (
              <span className="ml-1 inline-flex min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[10px] items-center justify-center">
                {counts[t.key]}
              </span>
            )}
          </button>
        ))}
      </nav>

      {current === 'disputed' && (
        <div className="flex gap-1 text-xs">
          {['open', 'resolved'].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setDisputeView(v)}
              className={`h-7 px-3 rounded-full capitalize ${disputeView === v ? 'bg-red-600 text-white' : 'bg-white text-text-black border border-gray-border'}`}
            >
              {v}
            </button>
          ))}
        </div>
      )}

      {current === 'issued' && toConfirm.length > 1 && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await confirmIssuesService(toConfirm.map((i) => i._id));
            setBusy(false);
            changed();
          }}
          className={`${btn} self-start bg-brand-green text-white`}
        >
          Accept all ({toConfirm.length})
        </button>
      )}

      {shown.length ? (
        <ul className="flex flex-col gap-2">
          {shown.map((i) => (
            <IssueCard
              key={`${i._id}_${i.status}_${i.trail.length}`}
              issue={i}
              people={value.people}
              open={openId === i._id}
              onToggle={() => setOpenId(openId === i._id ? null : i._id)}
              onChanged={changed}
              dark={dark}
            />
          ))}
        </ul>
      ) : (
        <p className="text-sm opacity-70">Nothing here.</p>
      )}
    </div>
  );
};

export default ShiftIssues;
