'use client';
import React, { useEffect, useRef, useState } from 'react';
import {
  FaCheck,
  FaChevronDown,
  FaChevronUp,
  FaComments,
  FaTimes,
  FaTrashAlt,
  FaUndo,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import {
  approveSheetService,
  fetchSheetService,
  fetchSheetsService,
  readSheetService,
  removeSheetService,
  sendBackSheetService,
  sheetMessageService,
} from '@/services/stockTakeServices';
import { fmt } from './CountCard';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import MentionInput, {
  MentionField,
} from '@/components/account/common/messages/MentionInput';
import { withTags } from '@/components/account/common/messages/MessageThread';

/*
  Staff counts in a stock take (a sheet per person per area: WIP at a work station, or bulk when
  allowed). The counter submits it; a manager approves it (it then counts in the stock take) or
  sends it back with a note; both can write messages. Everything is kept in order, like a chat:
  your messages on the right, others' on the left, steps (started, approved ...) in the middle.
*/
export const SHEET_STATUS = {
  draft: { label: 'Counting', className: 'bg-gray-100 text-text-gray' },
  submitted: {
    label: 'Waiting for approval',
    className: 'bg-amber-100 text-amber-800',
  },
  sent_back: { label: 'Sent back', className: 'bg-red-100 text-red-800' },
  approved: { label: 'Approved', className: 'bg-green-100 text-green-800' },
};
const ACTION_TEXT = {
  started: 'started counting',
  submitted: 'sent it for approval',
  approved: 'approved it',
  'sent back': 'sent it back',
  message: '',
};
const when = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export const StatusChip = ({ status }) => {
  const s = SHEET_STATUS[status] || SHEET_STATUS.draft;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${s.className}`}
    >
      {s.label}
    </span>
  );
};

const time = (value) =>
  new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
const STEP_LABEL = {
  submitted: 'Sent for approval',
  approved: 'Approved',
  'sent back': 'Sent back',
};

// a count of unread messages, as a small red bubble
export const UnreadBadge = ({ count, className = '' }) =>
  count > 0 ? (
    <span
      className={`min-w-5 h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center ${className}`}
      aria-label={`${count} unread`}
    >
      {count > 99 ? '99+' : count}
    </span>
  ) : null;

/*
  The conversation on a sheet, like a chat: collapsed to one bar (with the unread count and the
  latest message) so it is not lost under a long list; opened, it shows everything and a box to
  write. onRead: called when opened with something unread (marks it read).
*/
export const SheetTrail = ({
  trail,
  onSend, // (text, mentions) -> truthy when sent
  people = [], // who can be @-tagged
  busy,
  unread = 0,
  onRead,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const listRef = useRef(null);
  const askedAt = useRef(null); // the trail length when it was last marked read
  const messages = trail.filter((t) => t.note).length;
  const latest = [...trail].reverse().find((t) => t.note);

  // open: show the latest, and mark what came in as read
  useEffect(() => {
    if (!open) return;
    if (listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
    if (unread > 0 && askedAt.current !== trail.length) {
      askedAt.current = trail.length;
      onRead?.();
    }
  }, [open, trail.length, unread, onRead]);

  return (
    <section
      className={`rounded-xl border bg-white text-text-black overflow-hidden ${unread ? 'border-red-300' : 'border-gray-border'}`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-2 px-3 py-2 text-left"
      >
        <FaComments className="text-brand-blue shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="text-sm font-semibold">
            Messages{messages ? ` (${messages})` : ''}
          </span>
          {!open && latest && (
            <span className="block text-xs text-text-gray truncate">
              {latest.mine ? 'You' : latest.by?.name || 'Someone'}:{' '}
              {latest.note}
            </span>
          )}
        </span>
        <UnreadBadge count={unread} />
        {open ? (
          <FaChevronUp className="text-text-gray" />
        ) : (
          <FaChevronDown className="text-text-gray" />
        )}
      </button>
      {open && (
        <div className="flex flex-col gap-2 border-t border-gray-border bg-[#f0ede8] p-2">
          <ol
            ref={listRef}
            className="flex flex-col gap-1.5 max-h-80 overflow-y-auto px-1"
          >
            {trail.map((t, i) =>
              !t.note ? (
                <li key={i} className="self-center">
                  <span className="inline-block rounded-full bg-white/80 px-3 py-0.5 text-[11px] text-text-gray shadow-sm">
                    {t.mine ? 'You' : t.by?.name || 'Someone'}{' '}
                    {ACTION_TEXT[t.action]} · {when(t.at)}
                  </span>
                </li>
              ) : (
                <li
                  key={i}
                  className={`max-w-[85%] rounded-lg px-3 py-1.5 text-sm shadow-sm ${
                    t.mine
                      ? 'self-end bg-[#d9fdd3] rounded-tr-none'
                      : 'self-start bg-white rounded-tl-none'
                  }`}
                >
                  {!t.mine && (
                    <span className="block text-[11px] font-semibold text-brand-blue">
                      {t.by?.name || 'Someone'}
                    </span>
                  )}
                  {STEP_LABEL[t.action] && (
                    <span
                      className={`block text-[11px] font-semibold ${t.action === 'sent back' ? 'text-red-700' : t.action === 'approved' ? 'text-green-700' : 'text-amber-700'}`}
                    >
                      {STEP_LABEL[t.action]}
                    </span>
                  )}
                  <span className="whitespace-pre-wrap break-words">
                    {withTags(t.note, t.mentions)}
                  </span>
                  <span className="block text-right text-[10px] text-text-gray">
                    {time(t.at)}
                  </span>
                </li>
              )
            )}
          </ol>
          {onSend && (
            <MentionInput people={people} onSend={onSend} busy={busy} />
          )}
        </div>
      )}
    </section>
  );
};

// a manager looks at one staff count: its figures and messages; approve or send back
const SheetReview = ({ id, sheetId, materials, onClose, onChanged }) => {
  const [askConfirm, confirmModal] = useConfirm();
  const [sheet, setSheet] = useState(null);
  const [error, setError] = useState(null);
  const [note, setNote] = useState('');
  const [noteTags, setNoteTags] = useState([]); // people @-tagged in the note
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const read = () =>
    readSheetService(id, sheetId).then((r) => {
      if (r.error) return;
      setSheet((s) => (s ? { ...s, unread: 0 } : s));
      onChanged?.();
    });

  useEffect(() => {
    let live = true;
    fetchSheetService(id, sheetId).then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else setSheet(r.data);
    });
    return () => {
      live = false;
    };
  }, [id, sheetId]);

  const run = async (call) => {
    setBusy(true);
    setMessage(null);
    const r = await call();
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return false;
    }
    setSheet(r.data);
    if (r.message) setMessage({ error: false, text: r.message });
    onChanged?.();
    return true;
  };

  const materialOf = (mId) => materials.find((m) => m._id === mId);
  const batchName = (m, batchId) =>
    batchId
      ? m?.batches.find((b) => b._id === batchId)?.number || 'a batch'
      : sheet?.level === 'wip'
        ? 'in use'
        : 'batch not listed';
  const figureText = (c) =>
    [
      ...c.packs.map(
        (p) => `${fmt(p.count)} × ${p.name} (pack of ${fmt(p.quantity)})`
      ),
      ...(c.loose || !c.packs.length ? [fmt(c.loose)] : []),
    ].join(' + ');

  return (
    <div
      className="fixed inset-0 z-[85] bg-black/60 flex items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      {confirmModal}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Staff count"
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full h-full sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-xl p-4 flex flex-col gap-3 overflow-y-auto text-text-black"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-semibold">
              {sheet
                ? `${sheet.area?.name || 'Area'}${sheet.level === 'wip' ? ' (in use / WIP)' : ' (bulk)'}`
                : 'Staff count'}
            </h2>
            {sheet && (
              <p className="text-xs text-text-gray">
                Counted by {sheet.countedBy?.name || '—'}
                {sheet.submittedAt ? ` · sent ${when(sheet.submittedAt)}` : ''}
              </p>
            )}
          </div>
          <span className="flex items-center gap-2">
            {sheet && <StatusChip status={sheet.status} />}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 text-text-gray hover:text-text-black"
            >
              <FaTimes />
            </button>
          </span>
        </div>

        {error ? (
          <p className="text-sm text-error">{error}</p>
        ) : !sheet ? (
          <Spinner />
        ) : (
          <>
            {sheet.counts.length === 0 ? (
              <p className="text-sm text-text-gray">Nothing counted on it.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-gray-border rounded-md border border-gray-border">
                {sheet.counts.map((c) => {
                  const m = materialOf(c.material);
                  return (
                    <li
                      key={c._id}
                      className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 text-sm"
                    >
                      <span>
                        <span className="font-medium uppercase">
                          {c.materialName || m?.name}
                        </span>
                        <span className="block text-[11px] text-text-gray">
                          {batchName(m, c.batch)} · {figureText(c)}
                          {c.edited ? ' · changed' : ''}
                        </span>
                      </span>
                      <span className="font-semibold whitespace-nowrap">
                        {fmt(c.quantity)} {m?.unit || ''}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <SheetTrail
              trail={sheet.trail}
              busy={busy}
              unread={sheet.unread}
              onRead={read}
              defaultOpen
              people={sheet.people || []}
              onSend={(text, mentions) =>
                run(() => sheetMessageService(id, sheetId, text, mentions))
              }
            />

            {sheet.counts.length === 0 &&
              ['draft', 'sent_back'].includes(sheet.status) && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      !(await askConfirm(
                        `Remove this empty count of ${sheet.area?.name || 'the area'}?`
                      ))
                    )
                      return;
                    setBusy(true);
                    const r = await removeSheetService(id, sheetId);
                    setBusy(false);
                    if (r.error) {
                      setMessage({ error: true, text: r.error });
                      return;
                    }
                    onChanged?.();
                    onClose();
                  }}
                  className="self-start h-9 px-3 rounded-md border border-red-300 text-red-700 text-sm flex items-center gap-2"
                >
                  <FaTrashAlt /> Remove this empty count
                </button>
              )}

            {sheet.canReview && (
              <div className="flex flex-col gap-2 rounded-md border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm text-amber-900">
                  Approve it to count it in the stock take, or send it back with
                  what needs changing.
                </p>
                <MentionField
                  multiline
                  rows={2}
                  listBelow
                  value={note}
                  onChange={(text, mentions) => {
                    setNote(text);
                    setNoteTags(mentions);
                  }}
                  people={sheet.people || []}
                  placeholder="Note (needed to send it back), e.g. cups look too high, recount · @ to tag"
                  ariaLabel="Note"
                  className="w-full rounded-md border border-gray-border p-2 text-sm bg-white"
                />
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy || !note.trim()}
                    onClick={async () => {
                      if (
                        await run(() =>
                          sendBackSheetService(
                            id,
                            sheetId,
                            note.trim(),
                            noteTags
                          )
                        )
                      )
                        setNote('');
                    }}
                    className="h-9 px-3 rounded-md border border-red-300 text-red-700 text-sm flex items-center gap-2 disabled:opacity-50"
                  >
                    <FaUndo /> Send back
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        await run(() =>
                          approveSheetService(
                            id,
                            sheetId,
                            note.trim() || undefined,
                            noteTags
                          )
                        )
                      )
                        setNote('');
                    }}
                    className="h-9 px-4 rounded-md bg-brand-green text-white text-sm flex items-center gap-2 disabled:opacity-50"
                  >
                    <FaCheck /> Approve
                  </button>
                </div>
              </div>
            )}
            {message && (
              <p
                role="status"
                className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
              >
                {message.text}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
};

/*
  The staff counts of a stock take, for its managers: how many wait, and each one to open.
    version: bump to reload; initialSheet: open this one first (from a notification)
*/
export const StaffCounts = ({
  id,
  materials,
  version,
  initialSheet = null,
}) => {
  const [result, setResult] = useState({ key: null, sheets: [] });
  const [reload, setReload] = useState(0);
  const [open, setOpen] = useState(initialSheet);
  const key = `${version}:${reload}`;

  useEffect(() => {
    let live = true;
    fetchSheetsService(id).then((r) => {
      if (live)
        setResult({ key: `${version}:${reload}`, sheets: r.data || [] });
    });
    return () => {
      live = false;
    };
  }, [id, version, reload]);

  const sheets = result.sheets;
  const waiting = sheets.filter((s) => s.status === 'submitted').length;
  const unread = sheets.reduce((n, s) => n + (s.unread || 0), 0);

  return (
    <>
      {sheets.length > 0 && (
        <details
          className={`rounded-xl bg-white border p-3 ${waiting ? 'border-amber-300' : 'border-gray-border'} ${result.key !== key ? 'opacity-70' : ''}`}
          open={waiting > 0}
        >
          <summary className="cursor-pointer text-sm font-semibold text-text-black">
            <span className="inline-flex items-center gap-2">
              Staff counts: {sheets.length}
              {waiting ? ` · ${waiting} waiting for approval` : ''}
              <UnreadBadge count={unread} />
            </span>
          </summary>
          <ul className="mt-2 flex flex-col divide-y divide-gray-border">
            {sheets.map((s) => (
              <li key={s._id}>
                <button
                  type="button"
                  onClick={() => setOpen(s._id)}
                  className="w-full flex flex-wrap items-center justify-between gap-2 py-2 text-left text-sm hover:bg-gray-50"
                >
                  <span>
                    <span className="font-medium">
                      {s.area?.name}
                      {s.level === 'wip' ? ' (WIP)' : ' (bulk)'}
                    </span>
                    <span className="block text-[11px] text-text-gray">
                      {s.countedBy?.name} · {s.materials} material
                      {s.materials === 1 ? '' : 's'}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <UnreadBadge count={s.unread} />
                    <StatusChip status={s.status} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {open && (
        <SheetReview
          id={id}
          sheetId={open}
          materials={materials}
          onClose={() => setOpen(null)}
          onChanged={() => setReload((n) => n + 1)}
        />
      )}
    </>
  );
};
