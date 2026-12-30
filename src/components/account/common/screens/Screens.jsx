'use client';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { FaTv, FaUtensils, FaTabletAlt, FaClock } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import UpgradeHint from '@/components/account/common/UpgradeHint';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  createScreenCodeService,
  fetchScreensService,
  renameScreenService,
  signOutScreenService,
} from '@/services/screenServices';

/*
  Screens (Premium: 'self_service'): a branch's kitchen screen, self-service kiosk and waiting
  screen. A manager (or an admin with Branch management) makes a code for one screen, types it on
  the device with the business name, and the device stays signed in until it is signed out here.
    kitchen  opens in this console at /screen                (the kitchen staff's screen)
    kiosk    opens in the customer app at /screen            (customers order from it)
    waiting  opens in the customer app at /screen            (a TV: orders being made and ready)
  The code is shown once (only its hash is kept). Every step is in the screen's log.
  Backend: controllers/screenController.js. Without Premium the screens can still be seen and
  signed out; no new codes.
*/
const KIND_ICON = { kitchen: FaUtensils, kiosk: FaTabletAlt, waiting: FaTv };
const KIND_ABOUT = {
  kitchen:
    'For the kitchen: the orders to make, and a Ready button. Put it on a tablet or monitor at the pass.',
  kiosk:
    'For customers: they order by themselves and pay there or at the counter. Put it on a touch screen near the door or counter.',
  waiting:
    'For customers waiting: orders being made and ready to collect. Put it on a TV in the waiting area.',
};
const EVENT_TEXT = {
  code_made: 'Code made',
  signed_in: 'Signed in',
  renamed: 'Renamed',
  signed_out: 'Signed out',
  code_cancelled: 'Code cancelled',
};

const CUSTOMER_APP = (
  process.env.NEXT_PUBLIC_SMARTCO_CUSTOMER_URL || ''
).replace(/\/+$/, '');
// this console's address (the server doesn't know it: '' there, so the first render matches)
const noSubscribe = () => () => {};
const useOrigin = () =>
  useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => ''
  );
const addressFor = (app, origin) =>
  app === 'console'
    ? `${origin}/screen`
    : `${CUSTOMER_APP || 'the customer app'}/screen`;
const when = (d) =>
  d
    ? new Date(d).toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
const time = (d) =>
  d
    ? new Date(d).toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

const StatusChip = ({ s }) => {
  const [text, tone] =
    s.status === 'signed_in'
      ? s.active
        ? ['Online', 'bg-green-100 text-green-800']
        : ['Not heard from', 'bg-amber-100 text-amber-800']
      : s.status === 'code'
        ? [
            `Waiting for sign-in (until ${time(s.codeExpiresAt)})`,
            'bg-blue-50 text-blue-800',
          ]
        : s.status === 'expired'
          ? ['Code ran out', 'bg-gray-100 text-text-gray']
          : ['Signed out', 'bg-gray-100 text-text-gray'];
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${tone}`}
    >
      {text}
    </span>
  );
};

// the code just made: shown once, big, with where to type it
const CodeDialog = ({ made, origin, onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
    onClick={(e) => e.target === e.currentTarget && onClose()}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="The screen's code"
      className="w-full max-w-md rounded-xl bg-white p-5 text-text-black shadow-lg"
    >
      <h2 className="text-lg font-semibold">Code for {made.screen.name}</h2>
      <p className="mt-1 text-sm text-text-gray">
        {made.screen.kindLabel} at {made.screen.branchName}
      </p>
      <ol className="mt-4 flex flex-col gap-3 text-sm">
        <li>
          <span className="font-medium">1. On the screen, open</span>
          <span className="mt-1 block break-all rounded-lg bg-background-1 px-3 py-2 font-mono text-sm">
            {addressFor(made.screen.app, origin)}
          </span>
        </li>
        <li>
          <span className="font-medium">2. Type the business name</span>
          <span className="mt-1 block rounded-lg bg-background-1 px-3 py-2">
            {made.business}
          </span>
        </li>
        <li>
          <span className="font-medium">3. And this code</span>
          <span className="mt-1 block rounded-lg bg-background-1 px-3 py-3 text-center font-mono text-3xl font-bold tracking-widest">
            {made.code}
          </span>
        </li>
      </ol>
      <p className="mt-3 text-xs text-text-gray">
        It works once, until {time(made.expiresAt)}. It is shown only now: if it
        is lost, cancel it and make another.
      </p>
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md bg-brand-green px-4 py-2 text-sm font-semibold text-white hover:bg-green-shadow1"
        >
          Done
        </button>
      </div>
    </div>
  </div>
);

// make a code: the screen's name (optional)
const MakeDialog = ({ kind, busy, error, onMake, onClose }) => {
  const [name, setName] = useState('');
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-label={`New ${kind.label}`}
        className="w-full max-w-md rounded-xl bg-white p-5 text-text-black shadow-lg"
        onSubmit={(e) => {
          e.preventDefault();
          onMake(name);
        }}
      >
        <h2 className="text-lg font-semibold">
          New {kind.label.toLowerCase()}
        </h2>
        <p className="mt-1 text-sm text-text-gray">{KIND_ABOUT[kind.kind]}</p>
        <label className="mt-4 block text-sm">
          <span className="font-medium">Name it (optional)</span>
          <input
            className="mt-1 w-full rounded-lg border border-gray-border px-3 py-2"
            placeholder={
              kind.kind === 'kiosk' ? 'e.g. Front kiosk' : 'e.g. Main kitchen'
            }
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </label>
        {error && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-md border border-gray-border px-4 py-2 text-sm hover:bg-background-1"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-brand-green px-4 py-2 text-sm font-semibold text-white hover:bg-green-shadow1 disabled:opacity-60"
          >
            {busy ? 'Making…' : 'Make the code'}
          </button>
        </div>
      </form>
    </div>
  );
};

const ScreenRow = ({ s, showBranch, busy, onRename, onSignOut }) => {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(s.name);
  const Icon = KIND_ICON[s.kind] || FaTv;
  const live = s.status === 'signed_in' || s.status === 'code';
  return (
    <>
      <tr className="border-t border-gray-border align-top">
        <td className="px-3 py-2">
          {editing ? (
            <form
              className="flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await onRename(s, name)) setEditing(false);
              }}
            >
              <input
                className="w-40 rounded-md border border-gray-border px-2 py-1 text-sm"
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-label="Screen name"
                autoFocus
              />
              <button
                type="submit"
                disabled={busy}
                className="text-sm font-medium text-brand-blue"
              >
                Save
              </button>
              <button
                type="button"
                className="text-sm text-text-gray"
                onClick={() => {
                  setName(s.name);
                  setEditing(false);
                }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <span className="flex items-center gap-2 font-medium">
              <Icon className="shrink-0 text-text-gray" aria-hidden="true" />
              {s.name}
            </span>
          )}
          <span className="block text-xs text-text-gray">
            {s.kindLabel}
            {showBranch ? ` · ${s.branchName}` : ''}
          </span>
        </td>
        <td className="px-3 py-2">
          <StatusChip s={s} />
        </td>
        <td className="px-3 py-2 text-sm">
          {s.device || '—'}
          {s.signedInAt && (
            <span className="block text-xs text-text-gray">
              Since {when(s.signedInAt)}
            </span>
          )}
        </td>
        <td className="px-3 py-2 text-sm whitespace-nowrap">
          {s.status === 'signed_in'
            ? when(s.lastSeenAt)
            : s.signedOutAt
              ? when(s.signedOutAt)
              : '—'}
        </td>
        <td className="px-3 py-2 text-right whitespace-nowrap">
          <div className="flex justify-end gap-3 text-sm">
            <button
              type="button"
              className="text-brand-blue hover:underline"
              onClick={() => setOpen(!open)}
            >
              {open ? 'Hide log' : 'Log'}
            </button>
            {live && !editing && (
              <button
                type="button"
                className="text-brand-blue hover:underline"
                onClick={() => setEditing(true)}
              >
                Rename
              </button>
            )}
            {live && (
              <button
                type="button"
                disabled={busy}
                className="font-medium text-red-700 hover:underline disabled:opacity-50"
                onClick={() => onSignOut(s)}
              >
                {s.status === 'code' ? 'Cancel code' : 'Sign out'}
              </button>
            )}
          </div>
        </td>
      </tr>
      {open && (
        <tr className="bg-background-1">
          <td colSpan={5} className="px-3 py-2">
            <ul className="flex flex-col gap-1 text-xs">
              {s.history.map((h, i) => (
                <li key={`${h.kind}${h.at}${i}`}>
                  <span className="text-text-gray">{when(h.at)}</span> ·{' '}
                  <span className="font-medium">
                    {EVENT_TEXT[h.kind] || h.kind}
                  </span>
                  {h.byName
                    ? ` by ${h.byName}`
                    : h.kind === 'signed_in'
                      ? ''
                      : ' on the screen'}
                  {h.note ? `: ${h.note}` : ''}
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
};

const Screens = ({ side = 'admin' }) => {
  const [branch, setBranch] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [making, setMaking] = useState(null); // a kind
  const [makeError, setMakeError] = useState('');
  const [made, setMade] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showOld, setShowOld] = useState(false);
  const [confirm, confirmModal] = useConfirm();
  const origin = useOrigin();

  const apply = (r) => {
    if (r.error) setError(r.error);
    else {
      setError('');
      setData(r.data);
    }
  };
  const load = useCallback(
    () => fetchScreensService(branch).then(apply),
    [branch]
  );
  useEffect(() => {
    let alive = true;
    const pull = () =>
      fetchScreensService(branch).then((r) => alive && apply(r));
    pull();
    const timer = setInterval(pull, 30 * 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [branch]);

  // one branch is chosen (managers with one branch: theirs)
  const branches = useMemo(() => data?.branches || [], [data]);
  const chosen = branch || (branches.length === 1 ? branches[0]._id : '');

  if (!data)
    return error ? (
      <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        {error}
      </p>
    ) : (
      <Spinner />
    );

  const shown = data.screens.filter(
    (s) => showOld || s.status === 'signed_in' || s.status === 'code'
  );
  const oldCount =
    data.screens.length -
    data.screens.filter((s) => s.status === 'signed_in' || s.status === 'code')
      .length;
  const kind = data.kinds.find((k) => k.kind === making);

  const make = async (name) => {
    setBusy(true);
    setMakeError('');
    const r = await createScreenCodeService({
      branch: chosen,
      kind: making,
      name,
    });
    setBusy(false);
    if (r.error) return setMakeError(r.error);
    setMaking(null);
    setMade(r.data);
    return load();
  };
  const rename = async (s, name) => {
    setBusy(true);
    const r = await renameScreenService(s._id, name);
    setBusy(false);
    if (r.error) {
      setError(r.error);
      return false;
    }
    setMessage(r.message || '');
    await load();
    return true;
  };
  const signOut = async (s) => {
    const code = s.status === 'code';
    const yes = await confirm({
      title: code ? 'Cancel this code?' : `Sign out ${s.name}?`,
      message: code
        ? 'No device will be able to sign in with it.'
        : 'The screen goes back to its sign-in page. A new code is needed to sign it in again.',
      confirmText: code ? 'Cancel the code' : 'Sign it out',
      cancelText: 'Keep it',
      danger: true,
    });
    if (!yes) return;
    setBusy(true);
    const r = await signOutScreenService(s._id);
    setBusy(false);
    if (r.error) setError(r.error);
    else setMessage(r.message || '');
    load();
  };

  return (
    <div className="w-full p-3 md:p-8 flex flex-col gap-4">
      {confirmModal}
      {kind && (
        <MakeDialog
          kind={kind}
          busy={busy}
          error={makeError}
          onMake={make}
          onClose={() => {
            setMaking(null);
            setMakeError('');
          }}
        />
      )}
      {made && (
        <CodeDialog made={made} origin={origin} onClose={() => setMade(null)} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FaTv className="text-brand-green text-2xl" aria-hidden="true" />
          <div>
            <h1 className="text-xl font-semibold">Screens</h1>
            <p className="text-sm text-text-gray">
              The kitchen screen, self-service kiosk and waiting screen at{' '}
              {side === 'manager' ? 'your branch' : 'your branches'}.
            </p>
          </div>
        </div>
        {branches.length > 1 && (
          <select
            className="rounded-lg border border-gray-border bg-white px-3 py-2 text-sm"
            aria-label="Branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
          >
            <option value="">Every branch</option>
            {branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          {message}
        </p>
      )}

      {!data.canMake && <UpgradeHint feature="self_service" />}

      <div className="grid gap-3 md:grid-cols-3">
        {data.kinds.map((k) => {
          const Icon = KIND_ICON[k.kind] || FaTv;
          return (
            <div
              key={k.kind}
              className="flex flex-col gap-2 rounded-xl border border-gray-border bg-white p-4"
            >
              <span className="flex items-center gap-2 font-semibold">
                <Icon className="text-brand-green" aria-hidden="true" />{' '}
                {k.label}
              </span>
              <p className="text-sm text-text-gray">{KIND_ABOUT[k.kind]}</p>
              <p className="text-xs text-text-gray">
                Opens at{' '}
                <span className="break-all font-mono">
                  {addressFor(k.app, origin)}
                </span>
              </p>
              <div className="mt-auto pt-1">
                <button
                  type="button"
                  disabled={!data.canMake || !chosen}
                  onClick={() => setMaking(k.kind)}
                  className="rounded-md bg-brand-green px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-shadow1 disabled:opacity-50"
                >
                  Make a code
                </button>
                {data.canMake && !chosen && (
                  <span className="ml-2 text-xs text-text-gray">
                    Choose a branch first
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <section className="rounded-xl border border-gray-border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4">
          <h2 className="font-semibold">
            <FaClock
              className="mr-2 inline text-text-gray"
              aria-hidden="true"
            />
            Signed in and waiting ({data.screens.length - oldCount})
          </h2>
          {oldCount > 0 && (
            <label className="flex items-center gap-2 text-sm text-text-gray">
              <input
                type="checkbox"
                checked={showOld}
                onChange={(e) => setShowOld(e.target.checked)}
              />
              Show signed out and run-out codes ({oldCount}, last 30 days)
            </label>
          )}
        </div>
        {shown.length ? (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-text-gray">
                  <th className="px-3 py-2 font-medium">Screen</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Device</th>
                  <th className="px-3 py-2 font-medium">Last heard from</th>
                  <th className="px-3 py-2" aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {shown.map((s) => (
                  <ScreenRow
                    key={s._id}
                    s={s}
                    showBranch={!branch && branches.length > 1}
                    busy={busy}
                    onRename={rename}
                    onSignOut={signOut}
                  />
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="px-4 pb-4 pt-2 text-sm text-text-gray">
            No screens yet. Make a code above, then type it on the device.
          </p>
        )}
      </section>
    </div>
  );
};

export default Screens;
