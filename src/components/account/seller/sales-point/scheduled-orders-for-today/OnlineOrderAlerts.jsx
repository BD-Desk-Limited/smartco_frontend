'use client';
import React from 'react';
import { FaGlobe, FaTimes } from 'react-icons/fa';
import { usePlan } from '@/utilities/planFeatures';
import { useShift } from '../shift-management/ShiftContext';
import {
  answerNowOrderService,
  fetchTillDueOrdersService,
} from '@/services/onlineStoreServices';
import { SCHEDULED_TAB_KEY } from './ScheduledOrdersForToday';
import NowOrderDrawer from './NowOrderDrawer';

/*
  Online order pop-ups at the till: paid online orders whose pick-up time is within the branch's
  pop-up time (store settings, popupMinutes), and those already past it. Asked every minute while
  online. Who sees them: with shifts off, every till at the branch; with shifts on, only someone on
  a shift whose sales are open (not ending). Each order pops up once on this device (Dismiss or
  Open); onDue(count, attention) feeds the Scheduled orders badge and its red dot.
  "Pick up now" orders (toAccept) open a drawer with a chime (NowOrderDrawer) for anyone signed in
  at the till, managers and admins with their sales point PIN too, shifts or not (production staff
  have the production station, not the till). It stays until someone accepts or declines, with the
  time left (the branch's acceptMinutes); while there are any, it asks every 15 seconds.
*/
const EVERY_MS = 60000;
const FAST_MS = 15000;
const SHOWN_AT_ONCE = 3;
const seenKey = (branch) => `smartco.till.onlineSeen.${branch}`;
const readSeen = (branch) => {
  try {
    return new Set(JSON.parse(localStorage.getItem(seenKey(branch)) || '[]'));
  } catch {
    return new Set();
  }
};

const OnlineOrderAlerts = ({ workBranch, setActiveMenuItem, onDue }) => {
  const plan = usePlan();
  const shift = useShift();
  const branch = workBranch?._id ? String(workBranch._id) : null;
  const on = Boolean(plan.name) && plan.has('online_store');
  const [due, setDue] = React.useState({
    branch: null,
    list: [],
    toAccept: [],
    counter: 0, // kiosk orders waiting to be paid at the counter
    at: 0,
  });
  const [clock, setClock] = React.useState(0);
  const [busy, setBusy] = React.useState(null);
  const [declining, setDeclining] = React.useState(null); // { id, reason }
  const [problem, setProblem] = React.useState(null); // { id, message }
  const [nonce, setNonce] = React.useState(0);
  const [seen, setSeen] = React.useState({ branch: null, ids: new Set() });

  const list = due.branch === branch ? due.list : [];
  const toAccept = due.branch === branch ? due.toAccept : [];
  const counter = due.branch === branch ? due.counter : 0;
  const fast = toAccept.length > 0;

  React.useEffect(() => {
    if (!branch || !on) return undefined;
    let live = true;
    const check = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      fetchTillDueOrdersService(branch).then((r) => {
        if (!live || r.error) return;
        const at = Date.now();
        setDue({
          branch,
          list: r.data?.due || [],
          toAccept: r.data?.toAccept || [],
          counter: r.data?.counter?.length || 0,
          at,
        });
        setClock(at);
        setSeen((s) =>
          s.branch === branch ? s : { branch, ids: readSeen(branch) }
        );
      });
    };
    check();
    const every = setInterval(check, fast ? FAST_MS : EVERY_MS);
    return () => {
      live = false;
      clearInterval(every);
    };
  }, [branch, on, fast, nonce]);

  React.useEffect(() => {
    onDue?.(list.length + toAccept.length + counter, toAccept.length > 0);
  }, [list.length, toAccept.length, counter, onDue]);

  // the countdown on "now" orders
  React.useEffect(() => {
    if (!fast) return undefined;
    const tick = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(tick);
  }, [fast]);

  const now = clock || due.at || 0; // set from callbacks (render stays pure)
  const mayPop =
    !shift.enabled ||
    (Boolean(shift.shift) && shift.salesStateAt(now) === 'open');
  const ids = seen.branch === branch ? seen.ids : new Set();
  const fresh = mayPop ? list.filter((o) => !ids.has(o._id)) : [];
  const asking = toAccept.filter((o) => new Date(o.till?.by).getTime() > now);
  if (!fresh.length && !asking.length) return null;

  const answer = async (o, accept, reason = '') => {
    setBusy(o._id);
    setProblem(null);
    const r = await answerNowOrderService(o._id, accept, reason);
    setBusy(null);
    if (r.error) {
      setProblem({ id: o._id, message: r.message || r.error });
      setNonce((n) => n + 1);
      return;
    }
    setDeclining(null);
    setDue((d) => ({
      ...d,
      toAccept: d.toAccept.filter((x) => x._id !== o._id),
    }));
    setNonce((n) => n + 1);
  };

  const markSeen = (orderIds) => {
    const next = new Set([...ids, ...orderIds]);
    const kept = [...next].slice(-300);
    try {
      localStorage.setItem(seenKey(branch), JSON.stringify(kept));
    } catch {
      // storage full or blocked: they show again next time
    }
    setSeen({ branch, ids: new Set(kept) });
  };
  const open = () => {
    markSeen(fresh.map((o) => o._id));
    sessionStorage.setItem(SCHEDULED_TAB_KEY, 'online');
    setActiveMenuItem('scheduled-orders-for-today');
  };

  return (
    <>
      <NowOrderDrawer
        orders={asking}
        now={now}
        busy={busy}
        problem={problem}
        declining={declining}
        setDeclining={setDeclining}
        answer={answer}
      />
      {fresh.length > 0 && (
        <div
          className="fixed bottom-16 left-4 z-40 w-80 flex flex-col gap-2"
          role="status"
          aria-live="polite"
        >
          {fresh.slice(0, SHOWN_AT_ONCE).map((o) => {
            const at = new Date(o.pickup?.at);
            const late = at.getTime() < now;
            const items = o.items.reduce((s, l) => s + l.quantity, 0);
            return (
              <div
                key={o._id}
                className={`rounded-lg shadow-lg border-l-4 bg-white text-text-black p-3 text-sm ${
                  late ? 'border-red-500' : 'border-brand-green'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold flex items-center gap-2">
                    <FaGlobe className="text-brand-green" />
                    Online order {o.orderNumber}
                  </p>
                  <button
                    type="button"
                    onClick={() => markSeen([o._id])}
                    aria-label="Dismiss"
                    className="opacity-60 hover:opacity-100"
                  >
                    <FaTimes />
                  </button>
                </div>
                <p className="mt-1">
                  {o.contact?.name || 'A customer'} · {items} item
                  {items === 1 ? '' : 's'}
                </p>
                <p
                  className={late ? 'text-red-600 font-semibold' : 'opacity-80'}
                >
                  {late ? 'Pick-up time passed: ' : 'Pick up '}
                  {at.toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </p>
                {o.note && (
                  <p className="mt-1 text-amber-800">Note: {o.note}</p>
                )}
                <button
                  type="button"
                  onClick={open}
                  className="mt-2 px-3 py-1 rounded-md bg-brand-green text-white"
                >
                  Open online orders
                </button>
              </div>
            );
          })}
          {fresh.length > SHOWN_AT_ONCE && (
            <button
              type="button"
              onClick={open}
              className="rounded-md bg-white shadow p-2 text-sm text-brand-green"
            >
              +{fresh.length - SHOWN_AT_ONCE} more online orders
            </button>
          )}
        </div>
      )}
    </>
  );
};

export default OnlineOrderAlerts;
