'use client';
import React from 'react';
import { FaCheck, FaUtensils } from 'react-icons/fa';
import { useNotification } from '@/contexts/notificationContext';
import {
  kitchenTicketsService,
  ticketHandedOverService,
} from '@/services/screenServices';

/*
  The till's Kitchen tab (Premium 'self_service', stage 5; backend
  controllers/kitchenTicketController.js): till sales with made-to-order products, sent to the
  kitchen screen because one was on when the sale was made. The customer was given the number
  (T-14) on the payment screen and the receipt.
    Ready        the kitchen tapped Ready: call the number, hand it over, tap Handed over (it
                 leaves the waiting screen). Not handed over: it drops off after a while.
    Being made   still on the kitchen screen. Handed over here too if the kitchen forgot Ready.
  Polled every few seconds while open; onCount gets the number ready (the tab's count).
*/
const POLL_MS = 10 * 1000;
const nowMs = () => Date.now();
const timeText = (at) =>
  new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const minutesAgo = (at, now) =>
  Math.max(0, Math.round((now - new Date(at).getTime()) / 60000));

const Ticket = ({ t, now, ready, busy, onHandOver }) => (
  <li
    className={`flex flex-col gap-2 rounded-lg border-2 p-3 ${ready ? 'border-brand-green bg-green-50' : 'border-gray-200 bg-white'}`}
  >
    <div className="flex items-start justify-between gap-2">
      <div>
        <div className="text-2xl font-black tracking-tight text-gray-900">
          {t.number}
        </div>
        {t.name && <div className="text-sm text-gray-700">{t.name}</div>}
      </div>
      <div className="text-right text-xs text-gray-600">
        {ready
          ? `Ready ${minutesAgo(t.readyAt, now) === 0 ? 'just now' : `${minutesAgo(t.readyAt, now)} min ago`}`
          : `Sent ${timeText(t.sentAt)}`}
        {t.orderId && <div className="text-[10px] opacity-70">{t.orderId}</div>}
      </div>
    </div>
    <ul className="text-sm text-gray-800">
      {t.items.map((l, i) => (
        <li key={`${t._id}:${i}`}>
          {l.quantity} × {l.name}
          {l.choices.length > 0 && (
            <span className="text-gray-500"> ({l.choices.join(', ')})</span>
          )}
        </li>
      ))}
      {t.otherLines > 0 && (
        <li className="text-xs text-gray-500">
          + {t.otherLines} other item{t.otherLines === 1 ? '' : 's'} from the
          counter
        </li>
      )}
    </ul>
    <button
      type="button"
      disabled={busy}
      onClick={() => onHandOver(t)}
      className={`flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold disabled:opacity-50 ${ready ? 'bg-brand-green text-white hover:opacity-90' : 'border border-gray-300 text-gray-700 hover:bg-gray-50'}`}
    >
      <FaCheck aria-hidden="true" /> Handed over
    </button>
  </li>
);

const KitchenTicketsTab = ({ workBranch, onCount }) => {
  const { showNotification } = useNotification();
  const [data, setData] = React.useState(null);
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState('');
  const [now, setNow] = React.useState(nowMs);
  const branch = workBranch?._id;

  const apply = React.useCallback(
    (r) => {
      setNow(nowMs());
      if (r?.data) {
        setData(r.data);
        setError('');
        onCount?.(r.data.ready.length);
      } else if (r?.error) {
        setError(r.error);
      }
    },
    [onCount]
  );

  React.useEffect(() => {
    if (!branch) return undefined;
    let alive = true;
    const run = () =>
      kitchenTicketsService(branch).then((r) => alive && apply(r));
    run();
    const t = setInterval(run, POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [branch, apply]);

  const handOver = async (t) => {
    setBusy(t._id);
    const r = await ticketHandedOverService(t._id);
    setBusy('');
    if (r.error) {
      showNotification('error', 'Not handed over', r.error, 4000);
      return;
    }
    showNotification(
      'success',
      'Handed over',
      `${t.number} is off the waiting screen.`,
      2500
    );
    apply(await kitchenTicketsService(branch));
  };

  if (!data && error) return <p className="p-4 text-sm text-error">{error}</p>;
  if (!data) return <p className="p-4 text-sm opacity-70">Loading…</p>;

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-2">
      <p
        className={`flex items-center gap-2 rounded-md px-3 py-2 text-sm ${data.kitchenOn ? 'bg-green-50 text-green-900' : 'bg-gray-100 text-gray-700'}`}
      >
        <FaUtensils aria-hidden="true" />
        {data.kitchenOn
          ? 'The kitchen screen is on: sales with made-to-order items go to it, with a number for the customer.'
          : 'No kitchen screen is on: sales finish as usual. Orders already sent stay here.'}
      </p>
      <section>
        <h3 className="mb-2 font-semibold">
          Ready to hand over ({data.ready.length})
        </h3>
        {data.ready.length === 0 ? (
          <p className="text-sm opacity-70">Nothing ready.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {data.ready.map((t) => (
              <Ticket
                key={t._id}
                t={t}
                now={now}
                ready
                busy={busy === t._id}
                onHandOver={handOver}
              />
            ))}
          </ul>
        )}
        <p className="mt-1 text-xs opacity-60">
          Not handed over: it leaves after {data.readyShownMinutes} minutes.
        </p>
      </section>
      <section>
        <h3 className="mb-2 font-semibold">
          Being made ({data.making.length})
        </h3>
        {data.making.length === 0 ? (
          <p className="text-sm opacity-70">Nothing in the kitchen.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {data.making.map((t) => (
              <Ticket
                key={t._id}
                t={t}
                now={now}
                busy={busy === t._id}
                onHandOver={handOver}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};

export default KitchenTicketsTab;
