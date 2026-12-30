'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FaBell,
  FaBellSlash,
  FaCashRegister,
  FaCheck,
  FaGlobe,
  FaTabletAlt,
  FaUndo,
  FaUtensils,
} from 'react-icons/fa';
import {
  kitchenOrdersService,
  kitchenReadyService,
  kitchenRecallService,
} from '@/services/screenServices';

/*
  The kitchen screen's orders (stage 3; backend controllers/kitchenController.js): paid online and
  kiosk orders with made-to-order products at the screen's branch, and (stage 5) till sales with
  them made while this screen was on (Till, T- numbers, due at once).
    Make now     due to start within a few minutes (pick-up time less the preparation time), the
                 earliest first. Each card: the number, the name, how it was ordered, when it should
                 be ready (red once late), the made-to-order lines only (tap one to tick it off on
                 this screen), the note, how many other items the counter hands over, and Ready.
    Coming up    later today, with the time to start.
    Just ready   the last few minutes' Ready, each with Recall (a Ready tapped by mistake).
  A new order chimes (once sound is turned on here: browsers need a tap first). Polled every few
  seconds; a problem (offline, signed out, the plan) goes to the screen's own check-in handling.
*/
const POLL_MS = 8 * 1000;
const TICK_MS = 15 * 1000;
const SOUND_KEY = 'smartcoKitchenSound';

const nowMs = () => Date.now();
const timeText = (at) =>
  at
    ? new Date(at).toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const minutesBetween = (from, to) => Math.round((to - from) / 60000);
const title = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/\b\p{L}/gu, (c) => c.toUpperCase());

// a short two-note chime (no sound file to load)
const chime = (ctx) => {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  [880, 1320].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + i * 0.18);
    gain.gain.exponentialRampToValueAtTime(0.4, t + i * 0.18 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t + i * 0.18);
    osc.stop(t + i * 0.18 + 0.4);
  });
};

// till: a till sale sent here while this screen was on (a kitchen ticket, T- numbers)
const Channel = ({ channel }) =>
  channel === 'till' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-xs font-semibold text-amber-200">
      <FaCashRegister aria-hidden="true" /> Till
    </span>
  ) : channel === 'kiosk' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2 py-0.5 text-xs font-semibold text-sky-200">
      <FaTabletAlt aria-hidden="true" /> Kiosk
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/20 px-2 py-0.5 text-xs font-semibold text-violet-200">
      <FaGlobe aria-hidden="true" /> Online
    </span>
  );

const OrderCard = ({ order, now, ticked, onTick, busy, onReady }) => {
  const readyBy = order.readyBy ? new Date(order.readyBy).getTime() : null;
  const left = readyBy === null ? null : minutesBetween(now, readyBy);
  const late = left !== null && left < 0;
  const paidAgo = order.paidAt
    ? Math.max(0, minutesBetween(new Date(order.paidAt).getTime(), now))
    : null;
  return (
    <article
      className={`flex flex-col rounded-2xl border-2 bg-gray-800 ${late ? 'border-red-500' : 'border-gray-700'}`}
      aria-label={`Order ${order.orderNumber}`}
    >
      <header
        className={`flex items-start justify-between gap-2 rounded-t-xl px-4 py-3 ${late ? 'bg-red-600/30' : 'bg-black/30'}`}
      >
        <div className="min-w-0">
          <p className="text-3xl font-black tracking-tight">
            {order.orderNumber}
          </p>
          <p className="truncate text-lg text-white/80">{order.name}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-right">
          <Channel channel={order.channel} />
          {paidAgo !== null && (
            <span className="text-xs text-white/60">
              {paidAgo === 0 ? 'just now' : `${paidAgo} min ago`}
            </span>
          )}
        </div>
      </header>
      {readyBy !== null && (
        <p
          className={`px-4 pt-2 text-sm font-semibold ${late ? 'text-red-300' : left <= 3 ? 'text-amber-300' : 'text-white/70'}`}
        >
          {late
            ? `Late by ${-left} min (due ${timeText(readyBy)})`
            : `Ready by ${timeText(readyBy)}${left > 0 ? ` · in ${left} min` : ' · now'}`}
        </p>
      )}
      <ul className="flex flex-col gap-1 px-2 py-2">
        {order.lines.map((l, i) => {
          const key = `${order._id}:${i}`;
          const done = ticked.has(key);
          return (
            <li key={key}>
              <button
                type="button"
                onClick={() => onTick(key)}
                aria-pressed={done}
                className={`flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left hover:bg-white/5 ${done ? 'opacity-40' : ''}`}
              >
                <span className="min-w-[2.5rem] text-2xl font-black text-green-400">
                  {l.quantity}×
                </span>
                <span className="flex flex-col">
                  <span
                    className={`text-xl font-semibold ${done ? 'line-through' : ''}`}
                  >
                    {title(l.name)}
                  </span>
                  {l.choices.length > 0 && (
                    <span className="text-base text-white/70">
                      {l.choices.map(title).join(', ')}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {order.note && (
        <p className="mx-4 mb-2 rounded-lg bg-amber-400 px-3 py-2 text-base font-semibold text-black">
          Note: {order.note}
        </p>
      )}
      {order.otherLines > 0 && (
        <p className="px-4 pb-2 text-sm text-white/60">
          + {order.otherLines} other item{order.otherLines === 1 ? '' : 's'}{' '}
          from the counter
        </p>
      )}
      <div className="mt-auto p-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => onReady(order)}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-4 text-xl font-bold text-white hover:bg-green-500 disabled:opacity-50"
        >
          <FaCheck aria-hidden="true" /> {busy ? 'One moment…' : 'Ready'}
        </button>
      </div>
    </article>
  );
};

const KitchenOrders = ({ onProblem }) => {
  const [data, setData] = useState(null);
  const [now, setNow] = useState(nowMs);
  const [ticked, setTicked] = useState(() => new Set());
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [sound, setSound] = useState('off'); // off | on | blocked (needs a tap)
  const audio = useRef(null);
  const seen = useRef(null); // the order ids already shown (null: the first load)

  const apply = useCallback(
    (r) => {
      if (!r.data) return onProblem(r);
      const ids = r.data.now.map((o) => o._id);
      if (seen.current && ids.some((id) => !seen.current.has(id)))
        chime(audio.current);
      seen.current = new Set([...(seen.current || []), ...ids]);
      setData(r.data);
      return null;
    },
    [onProblem]
  );
  const load = useCallback(() => kitchenOrdersService().then(apply), [apply]);

  useEffect(() => {
    let alive = true;
    const run = () => kitchenOrdersService().then((r) => alive && apply(r));
    run();
    const t = setInterval(run, POLL_MS);
    const tick = setInterval(() => setNow(nowMs()), TICK_MS);
    return () => {
      alive = false;
      clearInterval(t);
      clearInterval(tick);
    };
  }, [apply]);

  // sound was on here before: try again (the browser may want a tap first)
  useEffect(() => {
    let wanted = false;
    try {
      wanted = localStorage.getItem(SOUND_KEY) === 'on';
    } catch {
      wanted = false;
    }
    if (!wanted || typeof window.AudioContext !== 'function') return;
    const ctx = new window.AudioContext();
    audio.current = ctx;
    Promise.resolve().then(() =>
      setSound(ctx.state === 'running' ? 'on' : 'blocked')
    );
  }, []);

  const turnSound = async (on) => {
    try {
      localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
    } catch {
      // storage blocked: on until the page reloads
    }
    if (!on) {
      setSound('off');
      return;
    }
    if (!audio.current && typeof window.AudioContext === 'function')
      audio.current = new window.AudioContext();
    await audio.current?.resume?.().catch(() => {});
    setSound(audio.current?.state === 'running' ? 'on' : 'blocked');
    chime(audio.current);
  };

  const tick = (key) =>
    setTicked((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const act = async (order, service) => {
    setBusyId(order._id);
    setError('');
    const r = await service(order._id);
    setBusyId(null);
    if (r.error) {
      if (r.signedOut || r.code === 'FEATURE_REQUIRED') return onProblem(r);
      setError(`${order.orderNumber}: ${r.error}`);
    }
    return load();
  };

  if (!data)
    return (
      <div className="flex flex-1 items-center justify-center text-white/60">
        Loading orders…
      </div>
    );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <p className="text-lg font-semibold">
          Make now{' '}
          <span className="rounded-full bg-green-600 px-2.5 py-0.5 text-base">
            {data.now.length}
          </span>
          {data.later.length > 0 && (
            <span className="ml-3 text-base font-normal text-white/60">
              {data.later.length} coming up
            </span>
          )}
        </p>
        {sound === 'on' ? (
          <button
            type="button"
            onClick={() => turnSound(false)}
            className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm text-white/80 hover:bg-white/10"
          >
            <FaBell aria-hidden="true" /> Sound on
          </button>
        ) : (
          <button
            type="button"
            onClick={() => turnSound(true)}
            className="flex items-center gap-2 rounded-md bg-amber-500 px-3 py-1.5 text-sm font-semibold text-black hover:bg-amber-400"
          >
            <FaBellSlash aria-hidden="true" />
            {sound === 'blocked'
              ? 'Tap to turn the sound back on'
              : 'Turn on sound for new orders'}
          </button>
        )}
      </div>
      {error && (
        <p className="mx-5 mb-2 rounded-lg bg-red-600 px-3 py-2 text-sm font-medium">
          {error}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
        {data.now.length === 0 ? (
          <div className="flex h-full min-h-[40vh] flex-col items-center justify-center gap-3 text-center text-white/60">
            <FaUtensils className="text-5xl text-white/20" aria-hidden="true" />
            <p className="text-2xl font-semibold text-white/80">
              Nothing to make right now
            </p>
            <p>New orders with made-to-order products show here.</p>
          </div>
        ) : (
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(290px,1fr))]">
            {data.now.map((o) => (
              <OrderCard
                key={o._id}
                order={o}
                now={now}
                ticked={ticked}
                onTick={tick}
                busy={busyId === o._id}
                onReady={(order) => act(order, kitchenReadyService)}
              />
            ))}
          </div>
        )}
      </div>

      {(data.later.length > 0 || data.ready.length > 0) && (
        <footer className="flex shrink-0 flex-col gap-2 border-t border-white/10 bg-black/40 px-5 py-3">
          {data.later.length > 0 && (
            <div className="flex items-center gap-3 overflow-x-auto">
              <span className="shrink-0 text-sm font-semibold text-white/70">
                Coming up
              </span>
              {data.later.map((o) => (
                <span
                  key={o._id}
                  className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-sm"
                >
                  <b>{o.orderNumber}</b> · {o.lines.length} item
                  {o.lines.length === 1 ? '' : 's'} · start{' '}
                  {timeText(o.startAt)}
                </span>
              ))}
            </div>
          )}
          {data.ready.length > 0 && (
            <div className="flex items-center gap-3 overflow-x-auto">
              <span className="shrink-0 text-sm font-semibold text-white/70">
                Just ready
              </span>
              {data.ready.map((o) => (
                <span
                  key={o._id}
                  className="flex shrink-0 items-center gap-2 rounded-lg bg-green-700/40 px-3 py-1 text-sm"
                >
                  <b>{o.orderNumber}</b> {timeText(o.readyAt)}
                  <button
                    type="button"
                    disabled={busyId === o._id}
                    onClick={() => act(o, kitchenRecallService)}
                    className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-white/80 hover:bg-white/10 disabled:opacity-50"
                    title="Ready by mistake: put it back to make"
                  >
                    <FaUndo aria-hidden="true" /> Recall
                  </button>
                </span>
              ))}
            </div>
          )}
        </footer>
      )}
    </div>
  );
};

export default KitchenOrders;
