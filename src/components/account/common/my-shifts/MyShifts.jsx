'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaChevronDown,
  FaChevronUp,
  FaClock,
  FaPlus,
  FaTimes,
  FaUserClock,
} from 'react-icons/fa';
import PastShifts from './PastShifts';
import Spinner from '@/components/account/common/Spinner';
import UpgradeHint from '@/components/account/common/UpgradeHint';
import MfaToggle from '@/components/account/admin/my-profile/components/mfa/MfaToggle';
import { getUserBranchesService } from '@/services/branchServices';
import { fetchMyStaffService } from '@/services/myStaffServices';
import {
  closeShiftService,
  endShiftSalesService,
  fetchShiftService,
  fetchShiftSettingsService,
  fetchShiftsService,
  openShiftSalesService,
  openShiftService,
  saveShiftSettingsService,
  updateShiftMembersService,
} from '@/services/shiftServices';
import ShiftIssues from '@/components/account/common/shift-issues/ShiftIssues';
import ShiftOpening from '@/components/account/common/shift-count/ShiftOpening';
import ShiftCount from '@/components/account/common/shift-count/ShiftCount';
import ShiftCountReview from '@/components/account/common/shift-count/ShiftCountReview';
import {
  clockLeft,
  useNow,
} from '@/components/account/seller/sales-point/shift-management/useNow';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  My shifts (managers: their branches; admins: every branch).
  The big switch (on top): shifts on / off at a branch (off is open to every plan, so nobody is
  locked out). Then three tabs; Open shifts and Set-up are blurred while shifts are off, Past shifts
  always works (a downgrade never hides past shift records).
    Open shifts  open one (a name, the staff on it with their position on it, seller / production,
                 which also becomes their My staffs position; who keeps the store), and each open
                 shift as a drop-down: who is on it (add / take off), its stock issues (ShiftIssues),
                 end sales (countdown) or open them again, close it (sales ended, issues signed for
                 and disputes closed first; without a stock count it is marked "not counted")
    Past shifts  closed shifts by date, each with everything that happened on it (PastShifts)
    Set-up       the usual shifts with their times (quick opening; a dashboard reminder when none is
                 open by then), the countdown staff get when sales are ended
  ?shift=&issue= (a notification) opens that shift's branch and the issue (Past shifts if closed).
  Server: Backend utilities/shifts.js, utilities/shiftIssues.js.
*/
const field =
  'h-9 rounded-md border border-gray-border px-2 text-sm bg-white text-text-black';
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
const SALES = {
  open: { label: 'Sales open', className: 'bg-green-100 text-green-800' },
  ending: { label: 'Sales ending', className: 'bg-amber-100 text-amber-800' },
  closed: { label: 'Sales closed', className: 'bg-red-100 text-red-800' },
};
const stateAt = (shift, now) =>
  shift.sales.state === 'ending' &&
  new Date(shift.sales.endsAt).getTime() <= now
    ? 'closed'
    : shift.sales.state;

// pick staff for a shift: tick, position, store-keeper
const StaffPicker = ({ staff, value, onChange, taken = [] }) => {
  const picked = new Map(value.map((m) => [m.user, m]));
  const set = (id, patch) =>
    onChange(
      picked.has(id)
        ? value.map((m) => (m.user === id ? { ...m, ...patch } : m))
        : [
            ...value,
            { user: id, position: 'seller', storeKeeper: false, ...patch },
          ]
    );
  const toggle = (s) =>
    picked.has(s._id)
      ? onChange(value.filter((m) => m.user !== s._id))
      : onChange([
          ...value,
          { user: s._id, position: s.position || 'seller', storeKeeper: false },
        ]);
  const choices = staff.filter((s) => s.active && !taken.includes(s._id));
  return (
    <div className="flex flex-col gap-1 max-h-72 overflow-y-auto rounded-md border border-gray-border p-2 bg-white">
      {choices.length === 0 && (
        <p className="text-sm text-text-gray">No staff to add.</p>
      )}
      {choices.map((s) => {
        const m = picked.get(s._id);
        return (
          <div
            key={s._id}
            className="flex flex-wrap items-center gap-2 text-sm py-1"
          >
            <label className="flex items-center gap-2 flex-1 min-w-[10rem]">
              <input
                type="checkbox"
                checked={Boolean(m)}
                onChange={() => toggle(s)}
              />
              {s.fullName}
              <span className="text-xs text-text-gray">{s.staffId}</span>
            </label>
            {m && (
              <>
                <select
                  value={m.position}
                  onChange={(e) => set(s._id, { position: e.target.value })}
                  aria-label={`${s.fullName}'s position`}
                  className="h-8 rounded-md border border-gray-border px-1 text-xs"
                >
                  <option value="seller">Seller</option>
                  <option value="production">Production</option>
                </select>
                <label className="flex items-center gap-1 text-xs">
                  <input
                    type="checkbox"
                    checked={m.storeKeeper}
                    onChange={(e) =>
                      set(s._id, { storeKeeper: e.target.checked })
                    }
                  />
                  Store-keeper
                </label>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
};

const Setup = ({ branch, settings, onSaved }) => {
  const [draft, setDraft] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const save = async (next = draft) => {
    setBusy(true);
    setMessage(null);
    const r = await saveShiftSettingsService({
      branch,
      ...next,
      enabled: settings.enabled,
    });
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setDraft(r.data);
    onSaved(r.data);
    setMessage({ error: false, text: r.message });
  };
  const names = draft.names || [];
  const setName = (i, patch) =>
    setDraft({
      ...draft,
      names: names.map((n, j) => (j === i ? { ...n, ...patch } : n)),
    });
  return (
    <section className="bg-white rounded-xl p-4 flex flex-col gap-3 text-sm">
      <h2 className="font-semibold text-text-black flex items-center gap-2">
        <FaClock className="text-brand-blue" /> Shift set-up
      </h2>
      <div className="flex flex-col gap-2">
        <span className="font-medium">Usual shifts</span>
        {names.map((n, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <input
              value={n.name}
              onChange={(e) => setName(i, { name: e.target.value })}
              placeholder="e.g. Morning"
              aria-label="Shift name"
              className={`${field} w-40`}
            />
            <input
              type="time"
              value={n.start}
              onChange={(e) => setName(i, { start: e.target.value })}
              aria-label="Starts"
              className={field}
            />
            <span className="text-text-gray">to</span>
            <input
              type="time"
              value={n.end}
              onChange={(e) => setName(i, { end: e.target.value })}
              aria-label="Ends"
              className={field}
            />
            <button
              type="button"
              onClick={() =>
                setDraft({ ...draft, names: names.filter((_, j) => j !== i) })
              }
              aria-label="Remove"
              className="p-2 text-text-gray hover:text-error"
            >
              <FaTimes />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setDraft({
              ...draft,
              names: [...names, { name: '', start: '', end: '' }],
            })
          }
          className="self-start text-brand-blue text-sm flex items-center gap-1"
        >
          <FaPlus /> Add a usual shift
        </button>
      </div>
      <label className="flex items-center gap-2">
        When sales are ended, staff get
        <input
          type="number"
          min={0}
          max={60}
          value={draft.countdownMinutes}
          onChange={(e) =>
            setDraft({ ...draft, countdownMinutes: Number(e.target.value) })
          }
          className={`${field} w-16`}
        />
        minutes to finish
      </label>
      {message && (
        <p
          role="status"
          className={message.error ? 'text-error' : 'text-green-700'}
        >
          {message.text}
        </p>
      )}
      <button
        type="button"
        disabled={busy || !settings.canEdit}
        onClick={() => save()}
        className="self-start h-9 px-4 rounded-md bg-brand-blue text-white disabled:opacity-50"
      >
        {busy ? 'Saving…' : 'Save set-up'}
      </button>
    </section>
  );
};

/*
  The big switch, above the tabs: shifts on / off at the branch. Turning on needs the plan; off is
  open to everyone (nobody is locked out).
*/
const ShiftSwitch = ({ branch, settings, onSaved }) => {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const toggle = async (on) => {
    setBusy(true);
    setMessage(null);
    const r = await saveShiftSettingsService({
      branch,
      enabled: on,
      names: settings.names || [],
      countdownMinutes: settings.countdownMinutes ?? 2,
    });
    setBusy(false);
    if (r.error) return setMessage({ error: true, text: r.error });
    onSaved(r.data);
    setMessage({ error: false, text: r.message });
  };
  return (
    <section className="bg-white rounded-xl p-4 flex flex-col gap-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[14rem]">
          <p className="font-semibold text-base">
            {settings.enabled && settings.planHasShifts
              ? 'Shifts are on at this branch'
              : 'Shifts are off at this branch'}
          </p>
          <p className="text-xs text-text-gray">
            On: staff sell, make and count only on an open shift they are on.
            Turn it off at any time to let everyone work without shifts.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <MfaToggle
            label="Shifts at this branch"
            checked={Boolean(settings.enabled && settings.planHasShifts)}
            disabled={
              busy ||
              (!settings.enabled && !settings.planHasShifts) ||
              !settings.canEdit
            }
            onChange={toggle}
          />
          <span className="text-xs font-semibold text-brand-blue">
            Shifts require the Pro plan
          </span>
        </div>
      </div>
      {!settings.planHasShifts && <UpgradeHint feature="shifts" compact />}
      {message && (
        <p
          role="status"
          className={message.error ? 'text-error' : 'text-green-700'}
        >
          {message.text}
        </p>
      )}
    </section>
  );
};

// a panel that only works with shifts on: blurred (with a note) while they are off
const NeedsShiftsOn = ({ on, children }) =>
  on ? (
    children
  ) : (
    <div className="relative">
      <div
        aria-hidden="true"
        className="blur-[2px] opacity-50 pointer-events-none select-none"
      >
        {children}
      </div>
      <div className="absolute inset-0 flex items-start justify-center pt-10">
        <p className="rounded-lg bg-white shadow px-4 py-3 text-sm font-medium">
          Turn shifts on above to use this. Past shifts stay open to you.
        </p>
      </div>
    </div>
  );

// a part of an open shift that opens and closes
const Part = ({ title, note, noteTone = 'red', open, onToggle, children }) => (
  <div className="border-t border-gray-border pt-3 flex flex-col gap-2">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="self-start flex flex-wrap items-center gap-2 font-semibold text-text-black"
    >
      {title}
      {note && (
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${noteTone === 'red' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}
        >
          {note}
        </span>
      )}
      <span className="text-xs text-brand-blue font-normal">
        {open ? 'Hide' : 'Show'}
      </span>
    </button>
    {open && <div className="rounded-lg bg-[#f5f6f8] p-3">{children}</div>}
  </div>
);

const LiveShift = ({
  shift,
  branch,
  staff,
  busyIds,
  now,
  onChanged,
  version,
  focusIssue,
  startOpen = false,
}) => {
  const [askConfirm, confirmModal] = useConfirm();
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState(startOpen || Boolean(focusIssue));
  const [showIssues, setShowIssues] = useState(Boolean(focusIssue));
  const [showOpening, setShowOpening] = useState(false);
  const [showCount, setShowCount] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const [reviewTick, setReviewTick] = useState(0);
  const counting = shift.count?.status === 'counting';
  const handover = shift.opening?.handover?.status;
  const openingNote =
    handover === 'disputed'
      ? 'disputed'
      : handover === 'waiting'
        ? 'not taken over yet'
        : shift.opening?.source === 'shift' && !shift.opening?.counted
          ? 'last shift not counted'
          : '';
  const waiting = shift.issues || {};
  const issueNote = [
    waiting.pending ? `${waiting.pending} to issue` : '',
    waiting.issued ? `${waiting.issued} not signed for` : '',
    waiting.disputed ? `${waiting.disputed} disputed` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const [add, setAdd] = useState([]);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const state = stateAt(shift, now);
  const act = async (name, call) => {
    setBusy(name);
    setMessage(null);
    const r = await call();
    setBusy(null);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setMessage({ error: false, text: r.message });
    onChanged();
  };
  const memberIds = shift.members.map((m) => m.user._id);
  return (
    <li className="bg-white rounded-xl p-4 flex flex-col gap-3 text-sm">
      {confirmModal}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex flex-wrap items-start justify-between gap-2 text-left"
      >
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-base text-text-black">
            {shift.name}{' '}
            <span className="text-xs font-normal text-text-gray">
              {shift.number}
            </span>
          </p>
          <p className="text-xs text-text-gray">
            Opened by {shift.openedBy} · {when(shift.openedAt)} ·{' '}
            {shift.members.length} on it
          </p>
          {issueNote && !expanded && (
            <span className="mt-1 inline-block rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-xs font-semibold">
              {issueNote}
            </span>
          )}
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${SALES[state].className}`}
        >
          {SALES[state].label}
          {state === 'ending'
            ? ` · ${clockLeft(new Date(shift.sales.endsAt).getTime() - now)}`
            : ''}
        </span>
        {expanded ? (
          <FaChevronUp className="mt-1 text-text-gray" />
        ) : (
          <FaChevronDown className="mt-1 text-text-gray" />
        )}
      </button>
      {expanded && (
        <>
          <ul className="flex flex-wrap gap-2">
            {shift.members.map((m) => (
              <li
                key={m.user._id}
                className="rounded-full border border-gray-border px-3 py-1 flex items-center gap-2"
              >
                {m.user.name}
                <span className="text-xs text-text-gray capitalize">
                  {m.position}
                  {m.storeKeeper ? ' · store' : ''}
                </span>
                <button
                  type="button"
                  aria-label={`Take ${m.user.name} off`}
                  disabled={Boolean(busy)}
                  onClick={() =>
                    act('remove', () =>
                      updateShiftMembersService(shift._id, {
                        remove: [m.user._id],
                      })
                    )
                  }
                  className="text-text-gray hover:text-error"
                >
                  <FaTimes className="text-[10px]" />
                </button>
              </li>
            ))}
            {shift.members.length === 0 && (
              <li className="text-text-gray">No one on it yet.</li>
            )}
          </ul>
          {adding ? (
            <div className="flex flex-col gap-2">
              <StaffPicker
                staff={staff}
                value={add}
                onChange={setAdd}
                taken={[...memberIds, ...busyIds]}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!add.length || Boolean(busy)}
                  onClick={() =>
                    act('add', () =>
                      updateShiftMembersService(shift._id, { add })
                    ).then(() => {
                      setAdd([]);
                      setAdding(false);
                    })
                  }
                  className="h-9 px-4 rounded-md bg-brand-blue text-white disabled:opacity-50"
                >
                  Add them
                </button>
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="h-9 px-4 rounded-md border border-gray-border"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="self-start text-brand-blue flex items-center gap-1"
            >
              <FaPlus /> Add people
            </button>
          )}
          <Part
            title="Opening stock"
            note={openingNote}
            noteTone={handover === 'disputed' ? 'red' : 'amber'}
            open={showOpening}
            onToggle={() => setShowOpening((v) => !v)}
          >
            <ShiftOpening shiftId={shift._id} manager onChanged={onChanged} />
          </Part>
          <div className="border-t border-gray-border pt-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setShowIssues((v) => !v)}
              aria-expanded={showIssues}
              className="self-start flex items-center gap-2 font-semibold text-text-black"
            >
              Stock issues
              {issueNote && (
                <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-xs font-semibold">
                  {issueNote}
                </span>
              )}
              <span className="text-xs text-brand-blue font-normal">
                {showIssues ? 'Hide' : 'Show'}
              </span>
            </button>
            {showIssues && (
              <div className="rounded-lg bg-[#f5f6f8] p-3">
                <ShiftIssues
                  shiftId={shift._id}
                  focus={focusIssue}
                  refreshKey={version}
                  onChanged={onChanged}
                />
              </div>
            )}
          </div>
          <Part
            title="Stock count"
            note={
              counting
                ? `counting${shift.count.listName ? ` · ${shift.count.listName}` : ''}`
                : ''
            }
            noteTone="amber"
            open={showCount}
            onToggle={() => setShowCount((v) => !v)}
          >
            <ShiftCount
              shiftId={shift._id}
              branch={branch}
              manager
              onChanged={() => {
                setReviewTick((t) => t + 1);
                if (!counting) onChanged();
              }}
            />
          </Part>
          <Part
            title="Closing stock: expected against counted"
            open={showReview}
            onToggle={() => setShowReview((v) => !v)}
          >
            <ShiftCountReview shiftId={shift._id} refreshKey={reviewTick} />
          </Part>
          <div className="flex flex-wrap gap-2 border-t border-gray-border pt-3">
            {state === 'open' ? (
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  act('end', () => endShiftSalesService(shift._id))
                }
                className="h-9 px-4 rounded-md bg-amber-500 text-white disabled:opacity-50"
              >
                End sales
              </button>
            ) : (
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  act('open', () => openShiftSalesService(shift._id))
                }
                className="h-9 px-4 rounded-md bg-brand-green text-white disabled:opacity-50"
              >
                Open sales again
              </button>
            )}
            <button
              type="button"
              disabled={Boolean(busy) || state !== 'closed'}
              title={
                state !== 'closed'
                  ? 'End sales first (and let the countdown run out)'
                  : ''
              }
              onClick={async () => {
                if (
                  await askConfirm(
                    counting
                      ? `Close ${shift.name}?\n\nThe count becomes the shift's closing stock (what was not counted closes at the expected figure) and the next shift opens from it. Differences over the limit need a reason first.\n\nAfter closing, it can only be viewed (Past shifts).`
                      : `Close ${shift.name}?\n\nThe stock at the work station has not been counted. The shift will be marked "Stock was not counted at closing", and the next shift opens with a warning.\n\nAfter closing, it can only be viewed (Past shifts).`
                  )
                ) {
                  act('close', () => closeShiftService(shift._id));
                }
              }}
              className="h-9 px-4 rounded-md border border-error text-error disabled:opacity-40"
            >
              Close shift
            </button>
          </div>
          {message && (
            <p
              role="status"
              className={message.error ? 'text-error' : 'text-green-700'}
            >
              {message.text}
            </p>
          )}
        </>
      )}
    </li>
  );
};

const TABS = [
  { key: 'live', label: 'Open shifts' },
  { key: 'past', label: 'Past shifts' },
  { key: 'setup', label: 'Set-up' },
];

const MyShifts = () => {
  const [branches, setBranches] = useState(null);
  const [branch, setBranch] = useState('');
  const [settings, setSettings] = useState(null);
  const [shifts, setShifts] = useState(null);
  const [staff, setStaff] = useState([]);
  const [version, setVersion] = useState(0);
  const [form, setForm] = useState({ name: '', members: [] });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [tab, setTab] = useState(null); // live | past | setup
  const [linkShift, setLinkShift] = useState(null);
  const now = useNow(1000);
  // a notification link: ?shift=<id>&issue=<id> opens that shift's stock issue
  const [link] = useState(() => {
    if (typeof window === 'undefined') return {};
    const q = new URLSearchParams(window.location.search);
    return { shift: q.get('shift'), issue: q.get('issue') };
  });

  useEffect(() => {
    if (!link.shift) return undefined;
    let live = true;
    fetchShiftService(link.shift).then((r) => {
      if (!live || !r.data?.branch?._id) return;
      setBranch(String(r.data.branch._id));
      setLinkShift(r.data);
    });
    return () => {
      live = false;
    };
  }, [link.shift]);

  useEffect(() => {
    let live = true;
    Promise.all([getUserBranchesService(), fetchMyStaffService()]).then(
      ([b, s]) => {
        if (!live) return;
        setBranches(
          (b.data || []).map((x) => ({ _id: String(x._id), name: x.name }))
        );
        setStaff(s.data?.staff || []);
      }
    );
    return () => {
      live = false;
    };
  }, []);
  const current = branch || branches?.[0]?._id || '';

  useEffect(() => {
    if (!current) return undefined;
    let live = true;
    Promise.all([
      fetchShiftSettingsService(current),
      fetchShiftsService({ branch: current, status: 'open' }),
    ]).then(([s, list]) => {
      if (!live) return;
      setSettings({ branch: current, ...(s.data || {}), error: s.error });
      setShifts({ branch: current, list: list.data || [] });
    });
    return () => {
      live = false;
    };
  }, [current, version]);
  // keep the open shifts' sales states fresh (countdowns, other managers)
  useEffect(() => {
    const id = setInterval(() => setVersion((v) => v + 1), 30000);
    return () => clearInterval(id);
  }, []);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const branchStaff = useMemo(
    () => staff.filter((s) => s.branches.some((b) => b._id === current)),
    [staff, current]
  );
  if (!branches) return <Spinner />;
  if (!branches.length)
    return <p className="p-6 text-sm text-text-gray">You have no branches.</p>;
  const ready = settings?.branch === current && shifts?.branch === current;
  const open = ready ? shifts.list.filter((s) => s.status === 'open') : [];
  const shiftsOn = Boolean(settings?.enabled && settings?.planHasShifts);
  const linkClosed = linkShift?.status === 'closed';
  const currentTab = tab || (linkClosed ? 'past' : 'live');
  const busyIds = open.flatMap((s) => s.members.map((m) => m.user._id));

  const start = async () => {
    setBusy(true);
    setMessage(null);
    const r = await openShiftService({
      branch: current,
      name: form.name,
      members: form.members,
    });
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setMessage({ error: false, text: r.message });
    setForm({ name: '', members: [] });
    refresh();
  };

  return (
    <div className="flex flex-col gap-4 p-3 md:p-6 max-w-5xl w-full mx-auto text-text-black">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <FaUserClock className="text-brand-blue" /> My shifts
          </h1>
          <p className="text-sm text-text-gray">
            Open shifts, put staff on them, issue stock to them, end and open
            sales, and close them.
          </p>
        </div>
        {branches.length > 1 && (
          <select
            value={current}
            onChange={(e) => setBranch(e.target.value)}
            aria-label="Branch"
            className={field}
          >
            {branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {!ready ? (
        <Spinner />
      ) : (
        <>
          {settings.error && (
            <p className="text-sm text-error">{settings.error}</p>
          )}
          <ShiftSwitch
            key={`switch_${current}`}
            branch={current}
            settings={settings}
            onSaved={(s) => setSettings({ branch: current, ...s })}
          />

          <nav
            aria-label="My shifts"
            className="flex gap-1 overflow-x-auto no-scrollbar border-b border-gray-border"
          >
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-current={currentTab === t.key ? 'page' : undefined}
                className={`h-10 px-4 text-sm whitespace-nowrap border-b-2 -mb-px ${
                  currentTab === t.key
                    ? 'border-brand-blue text-brand-blue font-semibold'
                    : 'border-transparent text-text-gray'
                }`}
              >
                {t.label}
                {t.key === 'live' && open.length > 0 && (
                  <span className="ml-1 text-xs">({open.length})</span>
                )}
              </button>
            ))}
          </nav>

          {currentTab === 'live' && (
            <NeedsShiftsOn on={shiftsOn}>
              <div className="flex flex-col gap-4">
                <section className="bg-white rounded-xl p-4 flex flex-col gap-3 text-sm">
                  <h2 className="font-semibold">Open a shift</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      list="shift-names"
                      value={form.name}
                      onChange={(e) =>
                        setForm({ ...form, name: e.target.value })
                      }
                      placeholder="Shift name, e.g. Morning"
                      aria-label="Shift name"
                      className={`${field} w-56`}
                    />
                    <datalist id="shift-names">
                      {(settings.names || []).map((n) => (
                        <option key={n.name} value={n.name} />
                      ))}
                    </datalist>
                  </div>
                  <span className="text-xs text-text-gray">
                    Who is on it, their position on this shift, and who keeps
                    the store (issues stock with you). Someone on another open
                    shift finishes it first.
                  </span>
                  <StaffPicker
                    staff={branchStaff}
                    value={form.members}
                    onChange={(members) => setForm({ ...form, members })}
                    taken={busyIds}
                  />
                  {message && (
                    <p
                      role="status"
                      className={
                        message.error ? 'text-error' : 'text-green-700'
                      }
                    >
                      {message.text}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={busy || !form.name.trim()}
                    onClick={start}
                    className="self-start h-9 px-4 rounded-md bg-brand-green text-white disabled:opacity-50"
                  >
                    {busy ? 'Opening…' : 'Open shift'}
                  </button>
                </section>

                <section className="flex flex-col gap-2">
                  <h2 className="font-semibold">Open shifts ({open.length})</h2>
                  {open.length === 0 ? (
                    <p className="text-sm text-text-gray">
                      No shift open: staff cannot work until one is.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {open.map((s) => (
                        <LiveShift
                          key={s._id}
                          shift={s}
                          branch={branch}
                          staff={branchStaff}
                          busyIds={busyIds}
                          now={now}
                          onChanged={refresh}
                          version={version}
                          startOpen={open.length === 1 || s._id === link.shift}
                          focusIssue={s._id === link.shift ? link.issue : null}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </NeedsShiftsOn>
          )}

          {currentTab === 'past' && (
            <PastShifts
              key={`past_${current}`}
              branch={current}
              focus={linkClosed ? link.shift : null}
              focusIssue={linkClosed ? link.issue : null}
            />
          )}

          {currentTab === 'setup' && (
            <NeedsShiftsOn on={shiftsOn}>
              <Setup
                key={current}
                branch={current}
                settings={settings}
                onSaved={(s) => setSettings({ branch: current, ...s })}
              />
            </NeedsShiftsOn>
          )}
        </>
      )}
    </div>
  );
};

export default MyShifts;
