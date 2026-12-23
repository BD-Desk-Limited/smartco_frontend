'use client';
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FaBell,
  FaBolt,
  FaChevronLeft,
  FaChevronRight,
  FaVolumeMute,
  FaVolumeUp,
} from 'react-icons/fa';

/*
  "Pick up now" orders waiting for an answer at the till (OnlineOrderAlerts): a drawer on the right
  that can't be dismissed, only tucked away to a ringing tab on the edge until each order is
  accepted or declined (or its time runs out). A chime plays when a new one comes in and every
  20 seconds while any wait; sound can be turned off on this device. The drawer opens again for a
  new order.
*/
const SOUND_KEY = 'smartco.till.onlineSound';
const RING_EVERY_MS = 20000;

let audio = null;
const audioCtx = () => {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audio) audio = new Ctx();
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return audio;
};
// three rising notes; browsers allow it once someone has touched the page (a till always has)
const chime = () => {
  try {
    const ctx = audioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [880, 1175, 1568].forEach((freq, i) => {
      const at = t + i * 0.18;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.55);
    });
  } catch {
    // no sound on this device: the drawer and the red dot still show
  }
};

const left = (by, now) => {
  const s = Math.max(0, Math.round((new Date(by).getTime() - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const NowOrderDrawer = ({
  orders,
  now,
  busy,
  problem,
  declining,
  setDeclining,
  answer,
}) => {
  const idsKey = orders.map((o) => o._id).join(',');
  const [tucked, setTucked] = React.useState({ key: null }); // tucked away for these orders
  const [sound, setSound] = React.useState(() => {
    try {
      return localStorage.getItem(SOUND_KEY) !== 'off';
    } catch {
      return true;
    }
  });
  // a new order (not just one fewer) opens the drawer again
  const open =
    tucked.key === null ||
    !idsKey.split(',').every((id) => tucked.key.split(',').includes(id));

  // the browser lets sound play once the page has been touched
  React.useEffect(() => {
    const unlock = () => audioCtx();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  // ring at once for a new order, then every 20 seconds while any wait
  const heard = React.useRef(new Set());
  React.useEffect(() => {
    if (!sound || !idsKey) return undefined;
    const ids = idsKey.split(',');
    if (ids.some((id) => !heard.current.has(id))) chime();
    ids.forEach((id) => heard.current.add(id));
    const every = setInterval(chime, RING_EVERY_MS);
    return () => clearInterval(every);
  }, [idsKey, sound]);

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    try {
      localStorage.setItem(SOUND_KEY, next ? 'on' : 'off');
    } catch {
      // kept for this visit only
    }
    if (next) chime();
  };

  if (!orders.length) return null;

  return (
    <AnimatePresence>
      {open ? (
        <motion.aside
          key="drawer"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 26, stiffness: 260 }}
          className="fixed top-0 right-0 z-50 h-full w-96 max-w-full bg-white text-text-black shadow-2xl border-l-4 border-amber-500 flex flex-col"
          role="dialog"
          aria-label="Online orders to accept"
        >
          <header className="p-3 bg-amber-500 text-white flex items-center gap-2">
            <FaBell className="motion-safe:animate-bounce" />
            <p className="font-semibold flex-1">
              {orders.length === 1
                ? 'An online order to accept'
                : `${orders.length} online orders to accept`}
            </p>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={sound ? 'Turn the sound off' : 'Turn the sound on'}
              title={sound ? 'Sound on' : 'Sound off'}
              className="p-1.5 rounded hover:bg-amber-600"
            >
              {sound ? <FaVolumeUp /> : <FaVolumeMute />}
            </button>
            <button
              type="button"
              onClick={() => setTucked({ key: idsKey })}
              aria-label="Tuck away"
              title="Tuck away (it stays on the edge until answered)"
              className="p-1.5 rounded hover:bg-amber-600"
            >
              <FaChevronRight />
            </button>
          </header>
          <p className="px-3 pt-2 text-xs opacity-70">
            The customer wants to pick it up now and pays once you accept. Not
            sure it can be ready? Ask the kitchen first.
          </p>
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">
            {orders.map((o) => {
              const items = o.items.reduce((s, l) => s + l.quantity, 0);
              const mine = declining?.id === o._id;
              return (
                <div
                  key={o._id}
                  className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold flex items-center gap-2">
                      <FaBolt className="text-amber-500" />
                      Order {o.orderNumber}
                    </p>
                    <span className="font-mono font-semibold text-amber-800">
                      {left(o.till?.by, now)}
                    </span>
                  </div>
                  <p className="mt-1">
                    {o.contact?.name || 'A customer'} · {items} item
                    {items === 1 ? '' : 's'}
                  </p>
                  <ul className="mt-1 opacity-80">
                    {o.items.map((l, i) => (
                      <li key={i}>
                        {l.quantity} × {l.name}
                        {l.choices?.length
                          ? ` (${l.choices.map((c) => c.name).join(', ')})`
                          : ''}
                      </li>
                    ))}
                  </ul>
                  {o.reward?.products?.length > 0 && (
                    <ul className="mt-1 text-emerald-800">
                      {o.reward.products.map((p, i) => (
                        <li key={i}>
                          {p.quantity} × {p.name}
                          {p.choices?.length
                            ? ` (${p.choices.map((c) => c.name).join(', ')})`
                            : ''}{' '}
                          · free (reward)
                        </li>
                      ))}
                    </ul>
                  )}
                  {o.note && (
                    <p className="mt-1 text-amber-800">Note: {o.note}</p>
                  )}
                  <p className="mt-1 text-xs text-amber-800">
                    Not answered in time, it is declined by itself.
                  </p>
                  {problem?.id === o._id && (
                    <p className="mt-1 text-red-600">{problem.message}</p>
                  )}
                  {mine ? (
                    <div className="mt-2 flex flex-col gap-2">
                      <input
                        value={declining.reason}
                        maxLength={200}
                        onChange={(e) =>
                          setDeclining({ id: o._id, reason: e.target.value })
                        }
                        placeholder="Why? (optional, the customer sees it)"
                        className="border rounded-md px-2 py-1 bg-white"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy === o._id}
                          onClick={() =>
                            answer(o, false, declining.reason.trim())
                          }
                          className="px-3 py-1.5 rounded-md bg-red-600 text-white disabled:opacity-50"
                        >
                          Decline
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeclining(null)}
                          className="px-3 py-1.5 rounded-md border bg-white"
                        >
                          Back
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        disabled={busy === o._id}
                        onClick={() => answer(o, true)}
                        className="flex-1 px-3 py-2 rounded-md bg-brand-green text-white font-semibold disabled:opacity-50"
                      >
                        {busy === o._id ? 'Accepting…' : 'Accept'}
                      </button>
                      <button
                        type="button"
                        disabled={busy === o._id}
                        onClick={() => setDeclining({ id: o._id, reason: '' })}
                        className="flex-1 px-3 py-2 rounded-md border border-red-300 bg-white text-red-700"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </motion.aside>
      ) : (
        <motion.button
          key="tab"
          type="button"
          initial={{ x: 60 }}
          animate={{ x: 0 }}
          exit={{ x: 60 }}
          onClick={() => setTucked({ key: null })}
          className="fixed right-0 top-1/3 z-50 rounded-l-lg bg-amber-500 text-white px-2 py-3 shadow-xl flex flex-col items-center gap-1"
          aria-label={`${orders.length} online orders to accept: open`}
        >
          <span className="relative flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75 motion-safe:animate-ping" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-red-600" />
          </span>
          <FaChevronLeft />
          <span className="text-xs font-bold">{orders.length}</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
};

export default NowOrderDrawer;
