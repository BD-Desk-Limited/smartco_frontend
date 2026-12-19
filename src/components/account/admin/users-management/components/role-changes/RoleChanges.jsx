'use client';
import React from 'react';
import Link from 'next/link';
import Spinner from '@/components/account/common/Spinner';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  cancelRoleChangeService,
  fetchRoleChangesService,
  rejectRoleChangeService,
  signRoleChangeService,
} from '@/services/usersServices';
import { formatTime } from '../permissions/permissionText';

/*
  Role changes: the ones waiting for a second admin's signature (sign, turn down, or cancel your
  own), and the latest done, turned down and cancelled. userId: one user's only.
*/
const STATUS = {
  pending: {
    label: 'Waiting for a signature',
    tone: 'bg-amber-100 text-amber-800',
  },
  done: { label: 'Done', tone: 'bg-green-100 text-green-800' },
  rejected: { label: 'Turned down', tone: 'bg-red-100 text-red-800' },
  cancelled: { label: 'Cancelled', tone: 'bg-gray-200 text-gray-700' },
};
const place = (p) =>
  p.role === 'admin'
    ? p.team
      ? `${p.roleText}, ${p.team.name}`
      : p.roleText
    : `${p.roleText} at ${p.branches.map((b) => b.name).join(', ') || 'no branch'}`;

const Change = ({ c, onAct, busy }) => {
  const [rejecting, setRejecting] = React.useState(false);
  const [note, setNote] = React.useState('');
  return (
    <li className="rounded-lg border p-3 flex flex-col gap-2 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          <Link
            href={`/pages/account/admin/users-management/user-details?id=${c.user._id}`}
            className="hover:underline"
          >
            {c.user.name}
          </Link>{' '}
          <span className="font-normal text-text-gray">
            {c.promotion ? 'promotion' : 'demotion'}
          </span>
        </span>
        <span
          className={`text-xs px-2 py-0.5 rounded-full ${STATUS[c.status].tone}`}
        >
          {STATUS[c.status].label}
        </span>
      </div>
      <p>
        {place(c.from)} → <b>{place(c.to)}</b>
      </p>
      <p className="text-text-gray">“{c.reason}”</p>
      <ul className="text-xs text-text-gray flex flex-col gap-0.5">
        {c.signatures.map((s, i) => (
          <li key={i}>
            {i === 0 ? 'Asked and signed' : 'Signed'} by <b>{s.by?.name}</b>,{' '}
            {formatTime(s.at)}
          </li>
        ))}
        {c.rejected && (
          <li>
            Turned down by <b>{c.rejected.by?.name}</b>,{' '}
            {formatTime(c.rejected.at)}: {c.rejected.note}
          </li>
        )}
        {c.cancelled && (
          <li>
            Cancelled by <b>{c.cancelled.by?.name}</b>,{' '}
            {formatTime(c.cancelled.at)}
            {c.cancelled.note ? `: ${c.cancelled.note}` : ''}
          </li>
        )}
      </ul>

      {c.status === 'pending' && !rejecting && (
        <div className="flex flex-wrap gap-2">
          {c.can.sign && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAct('sign', c)}
              className="h-9 px-4 rounded-md bg-brand-green text-white text-sm font-semibold disabled:opacity-50"
            >
              Sign it
            </button>
          )}
          {c.can.reject && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setRejecting(true)}
              className="h-9 px-3 rounded-md border border-gray-300 text-sm hover:bg-gray-50"
            >
              Turn down
            </button>
          )}
          {c.can.cancel && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onAct('cancel', c)}
              className="h-9 px-3 rounded-md border border-gray-300 text-sm hover:bg-gray-50"
            >
              Cancel it
            </button>
          )}
          {!c.can.sign && !c.can.cancel && (
            <span className="text-xs text-text-gray">
              Another admin with the Users permission must sign it.
            </span>
          )}
        </div>
      )}
      {rejecting && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onAct('reject', c, note);
          }}
        >
          <input
            autoFocus
            value={note}
            maxLength={300}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why not?"
            aria-label="Why not"
            className="h-9 flex-1 min-w-[12rem] rounded-md border border-gray-300 px-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy || !note.trim()}
            className="h-9 px-4 rounded-md bg-brand-green text-white text-sm font-semibold disabled:opacity-50"
          >
            Turn down
          </button>
          <button
            type="button"
            onClick={() => setRejecting(false)}
            className="h-9 px-3 rounded-md border border-gray-300 text-sm"
          >
            Back
          </button>
        </form>
      )}
    </li>
  );
};

const RoleChanges = ({ userId, reloadKey = 0, onChanged }) => {
  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [tick, setTick] = React.useState(0);
  const [confirm, confirmModal] = useConfirm();

  React.useEffect(() => {
    let live = true;
    fetchRoleChangesService(userId).then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else {
        setError('');
        setData(r.data);
      }
    });
    return () => {
      live = false;
    };
  }, [userId, reloadKey, tick]);

  const act = async (what, c, note) => {
    if (what === 'sign') {
      const yes = await confirm({
        title: 'Sign this role change?',
        message: `${c.user.name} becomes ${c.to.roleText.toLowerCase()} now. They are signed out everywhere, and permissions the new role cannot hold are taken away.`,
        confirmText: 'Sign it',
      });
      if (!yes) return;
    }
    if (what === 'cancel') {
      const yes = await confirm({
        title: 'Cancel this role change?',
        message: `${c.user.name} stays ${c.from.roleText.toLowerCase()}.`,
        confirmText: 'Cancel it',
        cancelText: 'Keep it',
      });
      if (!yes) return;
    }
    setBusy(true);
    setMessage('');
    const r =
      what === 'sign'
        ? await signRoleChangeService(c._id)
        : what === 'reject'
          ? await rejectRoleChangeService(c._id, note)
          : await cancelRoleChangeService(c._id);
    setBusy(false);
    if (r.error) setError(r.error);
    else {
      setError('');
      setMessage(
        r.message +
          (r.data?.review?.length
            ? ` They had given permissions to others: review those on the Permissions page.`
            : '')
      );
      onChanged?.();
    }
    setTick((t) => t + 1);
  };

  if (!data && !error) {
    return (
      <div className="flex justify-center py-6">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 text-sm text-text-black">
      {error && (
        <p role="alert" className="text-red-600">
          {error}
        </p>
      )}
      {message && <p className="text-brand-green">{message}</p>}
      {data && (
        <>
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">Waiting for a signature</h3>
            {!data.pending.length ? (
              <p className="text-text-gray">Nothing waiting.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.pending.map((c) => (
                  <Change key={c._id} c={c} onAct={act} busy={busy} />
                ))}
              </ul>
            )}
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">Earlier</h3>
            {!data.past.length ? (
              <p className="text-text-gray">No role changes yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.past.map((c) => (
                  <Change key={c._id} c={c} onAct={act} busy={busy} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
      {confirmModal}
    </div>
  );
};

export default RoleChanges;
