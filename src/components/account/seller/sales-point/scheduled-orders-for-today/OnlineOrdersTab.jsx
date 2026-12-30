'use client';
import React from 'react';
import {
  FaBarcode,
  FaBolt,
  FaCheckCircle,
  FaClock,
  FaGlobe,
  FaRegStickyNote,
  FaSearch,
  FaUserSlash,
  FaGift,
  FaCashRegister,
  FaTabletAlt,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import NoCodeHandover from './NoCodeHandover';
import { useNotification } from '@/contexts/notificationContext';
import { useAuth } from '@/contexts/authContext';
import { useShift } from '../shift-management/ShiftContext';
import { localYmd } from '@/services/orderScheduleServices';
import { commaNumberFormat } from '@/utilities/numbersUtils';
import {
  answerNowOrderService,
  collectOnlineOrderService,
  collectWithoutCodeService,
  fetchTillOnlineOrdersService,
  findOnlineOrderByCodeService,
  markOnlineOrderNoShowService,
  markOnlineOrderReadyService,
  takeKioskOrderService,
} from '@/services/onlineStoreServices';

/*
  The sales point's Online tab (Scheduled orders): online store orders for this branch
  (Backend controllers/onlineOrderTillController.js).
    Waiting     paid orders, soonest pick-up first (and those past their time, until the grace time
                makes them no-shows)
    Collected   handed over, in the dates shown
    To accept   "pick up now" orders: accept (the customer then pays) or decline, before the time
                runs out (the branch's acceptMinutes), or they are declined by themselves
    No-shows    not collected in time: refunded less the service charge (the customer bears it)
  Collect: the customer shows the 6-digit code in their app (a scanner types it, then Enter). The
  server records the till sale (paid "Online", the stock off) on whoever is logged in, and their shift.
  The till is never sent the code. A cashier sees today; a manager or admin can pick dates and mark a
  no-show once the pick-up time has passed.
  Self-service kiosk orders (Premium): handed over with their collection code too (on the kiosk's
  end screen and receipt). At the counter: those the customer chose to pay here; scanning the code
  finds one too; Take payment loads one into the cart (locked, like a restored scheduled order) and
  the cashier takes the money the usual way; the sale names it (kioskOrder) and it is made from
  then. Not paid within 30 minutes of being placed: it runs out (a sale from a till that was
  offline still brings it back).
*/
// what the customer paid for the items (less a reward's money off)
const paidOf = (o) => (o?.amounts?.items || 0) - (o?.amounts?.discount || 0);

const VIEWS = [
  { key: 'open', label: 'Waiting' },
  { key: 'to_accept', label: 'To accept' },
  { key: 'counter', label: 'At the counter' },
  { key: 'collected', label: 'Collected' },
  { key: 'no_show', label: 'No-shows' },
];
const REFRESH_MS = 60000;
const FAST_MS = 15000; // To accept: answers are due within minutes

const dayRange = (fromYmd, toYmd) => {
  const [fy, fm, fd] = fromYmd.split('-').map(Number);
  const [ty, tm, td] = toYmd.split('-').map(Number);
  return {
    from: new Date(fy, fm - 1, fd, 0, 0, 0, 0).toISOString(),
    to: new Date(ty, tm - 1, td, 23, 59, 59, 999).toISOString(),
  };
};
const timeOf = (at) =>
  at
    ? new Date(at).toLocaleString([], {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';
const money = (order, n) =>
  `${order?.currency?.symbol || ''}${commaNumberFormat(n || 0, 2)}`;
const itemCount = (order) =>
  (order?.items || []).reduce((s, l) => s + (l.quantity || 0), 0);

const StatusChip = ({ order, now }) => {
  const past = order.pickup?.at && new Date(order.pickup.at).getTime() < now;
  const chip = {
    paid: past
      ? ['Pick-up Time', 'bg-red-100 text-red-700']
      : ['Paid', 'bg-blue-100 text-blue-700'],
    ready: past
      ? ['Ready · Pick-up time', 'bg-red-100 text-red-700']
      : ['Ready', 'bg-green-100 text-green-700'],
    collected: ['Collected', 'bg-gray-200 text-gray-700'],
    no_show: ['No-show', 'bg-amber-100 text-amber-800'],
    awaiting_till: ['Pick up now: accept?', 'bg-amber-100 text-amber-800'],
    awaiting_counter: ['Pay at the counter', 'bg-sky-100 text-sky-800'],
  }[order.status] || [order.status, 'bg-gray-200 text-gray-700'];
  return (
    <span className={`text-xs rounded px-1.5 py-0.5 ${chip[1]}`}>
      {chip[0]}
    </span>
  );
};

/*
  A kiosk order -> the till's cart lines, from the till's own product list (its prices, its
  options: each component's choice matched by the material the customer chose; a required one with
  one choice comes with it; an optional one not chosen: none). -> { items, missing: [names] }
*/
// the time and a new till order id (outside render, for the handlers)
const nowMs = () => Date.now();
const newOrderId = () =>
  `ID-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const kioskCartItems = (order, products) => {
  const byId = new Map((products || []).map((p) => [String(p._id), p]));
  const missing = [];
  const items = [];
  (order.items || []).forEach((line, n) => {
    const product = byId.get(String(line.productId));
    if (!product) {
      missing.push(line.name);
      return;
    }
    const picked = new Set((line.choices || []).map((c) => String(c.choiceId)));
    const choices = (product.components || []).map((comp) => {
      const options = comp.materialChoices || [];
      const hit = options.find((m) =>
        picked.has(String(m.material?._id ?? m.material))
      );
      if (hit) return { choice: hit };
      if (!comp.isOptional && options.length === 1)
        return { choice: options[0] };
      return { choice: ' ' };
    });
    items.push({
      cartItemId: `${Date.now()}-${n}-${Math.random().toString(36).slice(2)}`,
      isPromo: false,
      product,
      quantity: line.quantity,
      choices,
    });
  });
  return { items, missing };
};

const OnlineOrdersTab = ({
  workBranch,
  mode,
  lightThemeStyle,
  darkThemeStyle,
  cart,
  setCart,
  products,
  setActiveMenuItem,
}) => {
  const { showNotification } = useNotification();
  const { user } = useAuth();
  const shift = useShift();
  const [confirm, confirmModal] = useConfirm();
  const manages =
    ['manager', 'admin'].some(
      (role) => user?.role === role || user?.consoleRole === role
    ) || user?.superAdmin === true;
  const branch = workBranch?._id ? String(workBranch._id) : null;
  const today = localYmd();
  const [view, setView] = React.useState('open');
  const [dates, setDates] = React.useState({ from: today, to: today });
  const datesValid = Boolean(dates.from && dates.to) && dates.from <= dates.to;
  const shownFrom = manages && datesValid ? dates.from : today;
  const shownTo = manages && datesValid ? dates.to : today;
  const [data, setData] = React.useState({
    key: null,
    orders: [],
    counts: {},
    noShowMinutes: null,
  });
  const [loading, setLoading] = React.useState(false);
  const [refresh, setRefresh] = React.useState(0);
  const [search, setSearch] = React.useState('');
  const [selectedId, setSelectedId] = React.useState(null);
  const [found, setFound] = React.useState(null); // an order found by its code
  const [codeText, setCodeText] = React.useState('');
  const [collectCode, setCollectCode] = React.useState('');
  const [noCodeOpen, setNoCodeOpen] = React.useState(false); // "No code?" (a manager approves)
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(null); // the last order collected here
  const [now, setNow] = React.useState(() => Date.now());
  const [declineReason, setDeclineReason] = React.useState(null); // null: not declining
  const codeRef = React.useRef(null);

  const key = `${branch}|${view}|${shownFrom}|${shownTo}`;
  React.useEffect(() => {
    if (!branch) return undefined;
    let live = true;
    const load = () => {
      setLoading(true);
      fetchTillOnlineOrdersService(branch, {
        view,
        ...dayRange(shownFrom, shownTo),
      }).then((r) => {
        if (!live) return;
        setLoading(false);
        setNow(Date.now());
        if (r.error) {
          showNotification('error', 'Online orders', r.error, 4000);
          return;
        }
        setData({ key, ...r.data });
      });
    };
    load();
    const every = setInterval(
      load,
      view === 'to_accept' ? FAST_MS : REFRESH_MS
    );
    return () => {
      live = false;
      clearInterval(every);
    };
  }, [branch, view, shownFrom, shownTo, key, refresh, showNotification]);

  const orders = data.key === key ? data.orders : [];
  const counts = data.key === key ? data.counts : {};
  const q = search.trim().toLowerCase();
  const shown = q
    ? orders.filter((o) =>
        [o.orderNumber, o.contact?.name, ...o.items.map((i) => i.name)]
          .join(' ')
          .toLowerCase()
          .includes(q)
      )
    : orders;
  const selected = found || orders.find((o) => o._id === selectedId) || null;
  const isOpen = ['paid', 'ready'].includes(selected?.status);
  const isKiosk = selected?.channel === 'kiosk';

  const replace = (order) => {
    setData((d) => ({
      ...d,
      orders: d.orders.map((o) => (o._id === order._id ? order : o)),
    }));
    if (found?._id === order._id) setFound(order);
  };

  const findByCode = async (e) => {
    e?.preventDefault();
    const code = codeText.replace(/\D/g, '');
    if (code.length !== 6) {
      showNotification(
        'warning',
        'Collection code',
        'A collection code is 6 digits.',
        3000
      );
      return;
    }
    setBusy(true);
    const r = await findOnlineOrderByCodeService(branch, code);
    setBusy(false);
    if (r.error) {
      showNotification('error', 'No order found', r.error, 5000);
      return;
    }
    setDone(null);
    setFound(r.data.order);
    setSelectedId(r.data.order._id);
    setCollectCode(code); // the code was just typed: ready to collect
    setCodeText('');
  };

  const markReady = async () => {
    setBusy(true);
    const r = await markOnlineOrderReadyService(selected._id);
    setBusy(false);
    if (r.error)
      return showNotification('error', 'Not marked ready', r.error, 4000);
    replace(r.data.order);
    showNotification(
      'success',
      'Ready',
      `${r.data.order.orderNumber}: the customer has been told.`,
      3000
    );
    return null;
  };

  const collect = async (e) => {
    e?.preventDefault();
    const code = collectCode.replace(/\D/g, '');
    if (code.length !== 6) {
      showNotification(
        'warning',
        'Collection code',
        "Type or scan the customer's 6-digit code.",
        3000
      );
      return;
    }
    if (shift.enabled && !shift.shift) {
      showNotification(
        'warning',
        'You are not on a shift',
        'Ask your manager to put you on an open shift to hand over orders.',
        4000
      );
      return;
    }
    setBusy(true);
    const r = await collectOnlineOrderService(
      selected._id,
      code,
      shift.shift?._id
    );
    setBusy(false);
    if (r.error) {
      showNotification('error', 'Not collected', r.error, 5000);
      return;
    }
    setDone(r.data.order);
    setFound(null);
    setSelectedId(null);
    setCollectCode('');
    setRefresh((n) => n + 1);
    codeRef.current?.focus();
  };

  // no code (lost, the receipt didn't print...): a manager or admin approves (NoCodeHandover)
  const collectWithoutCode = async (body) => {
    if (shift.enabled && !shift.shift) {
      showNotification(
        'warning',
        'You are not on a shift',
        'Ask your manager to put you on an open shift to hand over orders.',
        4000
      );
      return;
    }
    setBusy(true);
    const r = await collectWithoutCodeService(
      selected._id,
      body,
      shift.shift?._id
    );
    setBusy(false);
    if (r.error) {
      showNotification('error', 'Not handed over', r.error, 6000);
      return;
    }
    setNoCodeOpen(false);
    setDone(r.data.order);
    setFound(null);
    setSelectedId(null);
    setCollectCode('');
    setRefresh((n) => n + 1);
  };

  // a kiosk order to pay at the counter: into the cart, then the usual checkout
  const takeToCart = async () => {
    if (cart?.items?.length > 0) {
      showNotification(
        'warning',
        'The cart is not empty',
        'Pend or clear the order in the cart first.',
        4000
      );
      return;
    }
    if (shift.canAdd && !shift.canAdd(nowMs())) {
      showNotification(
        'warning',
        shift.shift
          ? 'Sales are closed on this shift'
          : 'You are not on a shift',
        'Ask your manager to put you on an open shift to take payments.',
        4000
      );
      return;
    }
    setBusy(true);
    const r = await takeKioskOrderService(selected._id);
    setBusy(false);
    if (r.error) {
      showNotification('error', 'Not taken', r.error, 5000);
      setSelectedId(null);
      setRefresh((n) => n + 1);
      return;
    }
    const order = r.data.order;
    const { items, missing } = kioskCartItems(order, products);
    if (missing.length) {
      showNotification(
        'error',
        'Not on this till',
        `${missing.join(', ')} isn't on this till's product list. Refresh the till, or ring the order up by hand.`,
        7000
      );
      return;
    }
    const startedAt = new Date().toISOString();
    setCart({
      linkedCustomer: null,
      items,
      orderId: newOrderId(),
      orderStartTime: startedAt,
      kioskOrder: order._id,
      kioskOrderNumber: order.orderNumber,
      // printed on the till receipt too: a second copy of the kiosk's code
      kioskCode: r.data.collectionCode || null,
      kioskName: order.contact?.name || '',
      kioskTotal: money(order, paidOf(order)),
    });
    showNotification(
      'success',
      'Kiosk order in the cart',
      `${order.orderNumber}: take the payment. It goes to the kitchen once paid.`,
      4000
    );
    setActiveMenuItem?.('cart');
  };

  const noShow = async () => {
    const yes = await confirm({
      title: `Mark ${selected.orderNumber} as not collected?`,
      message: `${selected.contact?.name || 'The customer'} gets their money back less the service charge, and is told.\nThe order can't be collected after this.`,
      confirmText: 'Mark as no-show',
      danger: true,
    });
    if (!yes) return;
    setBusy(true);
    const r = await markOnlineOrderNoShowService(selected._id, '');
    setBusy(false);
    if (r.error) return showNotification('error', 'Not marked', r.error, 4000);
    setFound(null);
    setSelectedId(null);
    setRefresh((n) => n + 1);
    showNotification(
      'success',
      'Marked as no-show',
      `${r.data.order.orderNumber}: the customer is being refunded less the service charge.`,
      4000
    );
    return null;
  };

  const answerNow = async (accept) => {
    setBusy(true);
    const r = await answerNowOrderService(
      selected._id,
      accept,
      accept ? '' : (declineReason || '').trim()
    );
    setBusy(false);
    if (r.error) {
      showNotification(
        'error',
        accept ? 'Not accepted' : 'Not declined',
        r.error,
        5000
      );
      setRefresh((n) => n + 1);
      return;
    }
    setDeclineReason(null);
    setSelectedId(null);
    setRefresh((n) => n + 1);
    showNotification(
      'success',
      accept ? 'Accepted' : 'Declined',
      accept
        ? `${r.data.order.orderNumber}: the customer is paying now. It shows under Waiting once paid.`
        : `${r.data.order.orderNumber}: the customer has been told.`,
      4000
    );
  };

  const panel = mode === 'light' ? lightThemeStyle : darkThemeStyle;
  const pickupPassed =
    selected?.pickup?.at && new Date(selected.pickup.at).getTime() <= now;

  return (
    <div className="h-full w-full flex flex-row justify-between gap-2">
      {confirmModal}
      <div
        className={`w-3/5 h-full p-4 rounded-lg overflow-y-auto no-scrollbar ${panel}`}
      >
        {/* collect by code: a scanner types the digits, then Enter */}
        <form onSubmit={findByCode} className="flex items-center gap-2 mb-3">
          <FaBarcode className="text-brand-green shrink-0" size={20} />
          <input
            ref={codeRef}
            autoFocus
            inputMode="numeric"
            maxLength={12}
            value={codeText}
            onChange={(e) => setCodeText(e.target.value)}
            placeholder="Scan or type the customer's collection code"
            aria-label="Collection code"
            className="flex-1 p-2 text-sm text-text-gray rounded-md border-2 border-gray-300 focus:outline-none focus:ring-2 focus:ring-brand-green"
          />
          <button
            type="submit"
            disabled={busy}
            className="px-3 py-2 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
          >
            Find
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 mb-2" role="tablist">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              role="tab"
              aria-selected={view === v.key}
              onClick={() => {
                setView(v.key);
                setSelectedId(null);
                setFound(null);
                setDeclineReason(null);
              }}
              className={`px-3 py-1 rounded-full text-sm border ${
                view === v.key
                  ? 'bg-brand-green text-white border-brand-green'
                  : 'border-brand-green text-brand-green'
              }`}
            >
              {v.label}
              {counts[v.key] > 0 ? ` (${counts[v.key]})` : ''}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-1 text-sm">
            <FaSearch className="opacity-60" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, order, item…"
              className="p-1 rounded-md border-2 border-gray-300 text-text-gray w-40"
            />
          </label>
        </div>

        {manages && (
          <div className="flex flex-wrap items-end gap-2 text-sm mb-2">
            <label className="flex flex-col">
              <span className="text-xs opacity-70">
                {view === 'open' ? 'Due up to' : 'From'}
              </span>
              <input
                type="date"
                value={view === 'open' ? dates.to : dates.from}
                onChange={(e) =>
                  setDates((d) =>
                    view === 'open'
                      ? {
                          from:
                            d.from > e.target.value ? e.target.value : d.from,
                          to: e.target.value,
                        }
                      : { ...d, from: e.target.value }
                  )
                }
                className="p-1 rounded-md border-2 border-gray-300 text-text-gray"
              />
            </label>
            {view !== 'open' && (
              <label className="flex flex-col">
                <span className="text-xs opacity-70">to</span>
                <input
                  type="date"
                  value={dates.to}
                  min={dates.from || undefined}
                  onChange={(e) =>
                    setDates((d) => ({ ...d, to: e.target.value }))
                  }
                  className="p-1 rounded-md border-2 border-gray-300 text-text-gray"
                />
              </label>
            )}
            <button
              type="button"
              onClick={() => setDates({ from: today, to: today })}
              className="px-2 py-1 rounded-md border border-brand-green text-brand-green"
            >
              Today
            </button>
          </div>
        )}
        {view === 'no_show' && (
          <p className="text-xs opacity-70 mb-2">
            Paid orders not collected
            {data.noShowMinutes
              ? ` within ${data.noShowMinutes} minutes of their pick-up time`
              : ''}
            , or marked by a manager. The customer is refunded less the service
            charge, which they bear.
          </p>
        )}
        <hr className="my-2 border-gray-300" />

        {loading && !orders.length ? (
          <Spinner color="brand-green" />
        ) : shown.length ? (
          <ul className="flex flex-col gap-2">
            {shown.map((o) => (
              <li key={o._id}>
                <button
                  type="button"
                  onClick={() => {
                    setFound(null);
                    setSelectedId(o._id);
                    setCollectCode('');
                    setDone(null);
                    setDeclineReason(null);
                  }}
                  className={`w-full text-left p-2 rounded-sm shadow-sm flex items-center justify-between gap-2 ${
                    selected?._id === o._id
                      ? mode === 'light'
                        ? 'bg-gray-shadow9'
                        : 'bg-gray-shadow1'
                      : mode === 'light'
                        ? 'hover:bg-gray-shadow8'
                        : 'hover:bg-gray-shadow2'
                  }`}
                >
                  <span className="flex flex-col">
                    <span className="font-semibold flex items-center gap-2">
                      {o.channel === 'kiosk' ? (
                        <FaTabletAlt
                          className="text-sky-600"
                          title="Placed on the self-service kiosk"
                        />
                      ) : (
                        <FaGlobe className="text-brand-green" />
                      )}
                      {o.contact?.name || 'Online customer'}
                      <StatusChip order={o} now={now} />
                      {o.note && (
                        <FaRegStickyNote
                          className="text-amber-600"
                          title="Has a note"
                        />
                      )}
                    </span>
                    <span className="text-sm opacity-70">
                      {o.orderNumber} · {itemCount(o)} item
                      {itemCount(o) === 1 ? '' : 's'}
                    </span>
                    <span className="text-sm font-semibold opacity-80 flex items-center gap-1">
                      <FaClock />
                      {view === 'to_accept'
                        ? `Answer by ${timeOf(o.till?.by)}`
                        : view === 'counter'
                          ? `Pay by ${timeOf(o.holdUntil)}, or it is removed`
                          : view === 'open'
                            ? `Pick up ${timeOf(o.pickup?.at)}`
                            : view === 'collected'
                              ? `Collected ${timeOf(o.collected?.at)}`
                              : `Pick-up was ${timeOf(o.pickup?.at)}`}
                    </span>
                  </span>
                  <span className="text-sm font-semibold">
                    {money(o, paidOf(o))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-center opacity-70 py-10">
            {q
              ? `No online orders match "${search}".`
              : view === 'to_accept'
                ? 'No "pick up now" orders to answer.'
                : view === 'counter'
                  ? 'No kiosk orders waiting to be paid here.'
                  : view === 'open'
                    ? 'No online orders waiting.'
                    : view === 'collected'
                      ? 'No online orders collected on these dates.'
                      : 'No no-shows on these dates.'}
          </p>
        )}
      </div>

      <div className="w-2/5 h-full p-3 overflow-y-auto no-scrollbar">
        {done && !selected && (
          <div className="rounded-md border border-green-500 p-3 mb-3 text-sm">
            <p className="font-semibold flex items-center gap-2 text-green-700">
              <FaCheckCircle /> {done.orderNumber} collected
            </p>
            <p className="mt-1">
              {done.counterPaid
                ? 'It was paid at the counter, so its sale is already made. '
                : `The sale is recorded: ${money(done, paidOf(done))} paid online, the stock taken off. `}
              Hand the order to {done.contact?.name || 'the customer'}.
            </p>
          </div>
        )}
        {selected ? (
          <div className="rounded-md border p-3 text-sm flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-base">
                  {selected.contact?.name || 'Online customer'}
                </p>
                <p className="opacity-70">
                  {selected.orderNumber}
                  {isKiosk ? ' · self-service kiosk' : ''}
                </p>
              </div>
              <StatusChip order={selected} now={now} />
            </div>
            <p>
              <span className="font-thin">Pick up: </span>
              <b>
                {selected.pickup?.mode === 'now'
                  ? `now (ready about ${timeOf(selected.pickup?.at)})`
                  : timeOf(selected.pickup?.at)}
              </b>
            </p>
            {selected.note && (
              <p className="rounded bg-amber-50 text-amber-900 border border-amber-300 p-2 flex gap-2">
                <FaRegStickyNote className="mt-0.5 shrink-0" />
                <span>
                  <b>Customer&apos;s note: </b>
                  {selected.note}
                </span>
              </p>
            )}
            <ul className="border-y">
              {selected.items.map((l, i) => (
                <li
                  key={`${l.productId}-${i}`}
                  className="py-2 flex justify-between gap-2 border-b last:border-b-0"
                >
                  <span>
                    <b>{l.quantity} ×</b> {l.name}
                    {l.choices?.length > 0 && (
                      <span className="block text-xs opacity-70">
                        {l.choices.map((c) => c.name).join(', ')}
                      </span>
                    )}
                  </span>
                  <span>{money(selected, l.lineTotal)}</span>
                </li>
              ))}
            </ul>
            {selected.reward && (
              <div className="rounded bg-emerald-50 text-emerald-900 border border-emerald-300 p-2">
                <p className="flex items-center gap-2 font-semibold">
                  <FaGift className="shrink-0" /> Reward:{' '}
                  {selected.reward.description}
                </p>
                {selected.reward.discount > 0 && (
                  <p className="flex justify-between mt-1">
                    <span>Money off (already taken off online)</span>
                    <span>−{money(selected, selected.reward.discount)}</span>
                  </p>
                )}
                {selected.reward.products?.length > 0 && (
                  <>
                    <p className="mt-1 text-xs">
                      Free, hand these over with the order:
                    </p>
                    <ul>
                      {selected.reward.products.map((p, i) => (
                        <li key={`${p.name}-${i}`} className="py-1">
                          <b>{p.quantity} ×</b> {p.name}
                          {p.choices?.length > 0 && (
                            <span className="block text-xs opacity-80">
                              {p.choices.map((c) => c.name).join(', ')}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
            <p className="flex justify-between font-semibold">
              <span>
                {selected.status === 'awaiting_till'
                  ? 'To pay online once accepted'
                  : selected.status === 'awaiting_counter'
                    ? 'To pay here'
                    : selected.counterPaid
                      ? 'Paid at the counter'
                      : isKiosk
                        ? 'Paid on the kiosk'
                        : 'Paid online'}
              </span>
              <span>{money(selected, paidOf(selected))}</span>
            </p>
            {selected.readyAt && isOpen && (
              <p className="text-xs opacity-70">
                Marked ready {timeOf(selected.readyAt)}
                {selected.readyOnKitchen ? ' on the kitchen screen' : ''}
              </p>
            )}
            {selected.collected && (
              <p className="text-xs opacity-70">
                Collected {timeOf(selected.collected.at)}
                {selected.collected.by
                  ? ` · tilled by ${selected.collected.by}`
                  : ''}
              </p>
            )}
            {selected.collected?.noCode && (
              <p className="text-xs rounded-md bg-amber-50 text-amber-900 px-2 py-1">
                Handed over without a code (
                {selected.collected.noCode.reasonLabel}
                {selected.collected.noCode.note
                  ? `: ${selected.collected.noCode.note}`
                  : ''}
                ), approved by{' '}
                {selected.collected.noCode.approvedBy || 'a manager'}.
              </p>
            )}
            {selected.noShow && (
              <p className="text-xs">
                {selected.noShow.auto
                  ? 'Not collected within the grace time.'
                  : `Marked by ${selected.noShow.by || 'a manager'}.`}{' '}
                Refund {money(selected, selected.refund?.amount)} (service
                charge {money(selected, selected.refund?.fee)} kept by the
                payment provider, borne by the customer).
              </p>
            )}

            {selected.status === 'awaiting_till' && (
              <div className="flex flex-col gap-2 mt-1">
                <p className="text-amber-800 flex items-center gap-1">
                  <FaBolt /> The customer wants it now. Answer by{' '}
                  {timeOf(selected.till?.by)}, or it is declined by itself.
                  {' Not sure? Ask the kitchen before you accept.'}
                </p>
                {declineReason === null ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => answerNow(true)}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-md bg-brand-green text-white disabled:opacity-50"
                    >
                      {busy ? 'Working…' : 'Accept'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeclineReason('')}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-md border border-red-500 text-red-600 disabled:opacity-50"
                    >
                      Decline
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <input
                      value={declineReason}
                      maxLength={200}
                      onChange={(e) => setDeclineReason(e.target.value)}
                      placeholder="Why? (optional, the customer sees it)"
                      className="p-2 rounded-md border-2 border-gray-300 text-text-gray"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => answerNow(false)}
                        disabled={busy}
                        className="px-3 py-1.5 rounded-md bg-red-600 text-white disabled:opacity-50"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeclineReason(null)}
                        className="px-3 py-1.5 rounded-md border"
                      >
                        Back
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {selected.status === 'awaiting_counter' && (
              <div className="flex flex-col gap-2 mt-1">
                <p className="text-sky-900">
                  The customer chose to pay here. Take payment puts it in the
                  cart; take the money as usual. It goes to the kitchen once
                  paid. Not paid by {timeOf(selected.holdUntil)}: removed.
                </p>
                <button
                  type="button"
                  onClick={takeToCart}
                  disabled={busy}
                  className="px-3 py-2 rounded-md bg-brand-green text-white flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <FaCashRegister /> {busy ? 'Working…' : 'Take payment'}
                </button>
              </div>
            )}

            {isOpen && (
              <>
                <form onSubmit={collect} className="flex flex-col gap-2 mt-1">
                  <label className="text-xs opacity-70" htmlFor="collect-code">
                    {isKiosk
                      ? `Call out ${selected.orderNumber} (${selected.contact?.name || 'kiosk'}). Collection code (on their kiosk receipt)`
                      : "Customer's collection code (in their app)"}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="collect-code"
                      inputMode="numeric"
                      maxLength={12}
                      value={collectCode}
                      onChange={(e) => setCollectCode(e.target.value)}
                      placeholder="6 digits"
                      className="flex-1 p-2 rounded-md border-2 border-gray-300 text-text-gray tracking-widest"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3 py-2 rounded-md bg-brand-green text-white disabled:opacity-50"
                    >
                      {busy ? 'Working…' : 'Collect'}
                    </button>
                  </div>
                </form>
                <div className="flex flex-wrap gap-2">
                  {selected.status === 'paid' && (
                    <button
                      type="button"
                      onClick={markReady}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-md border border-brand-green text-brand-green disabled:opacity-50"
                    >
                      Mark ready
                    </button>
                  )}
                  {selected.status === 'ready' && (
                    <button
                      type="button"
                      onClick={() => setNoCodeOpen(true)}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-md border border-amber-500 text-amber-700 disabled:opacity-50"
                    >
                      No code?
                    </button>
                  )}
                  {manages && pickupPassed && !selected.counterPaid && (
                    <button
                      type="button"
                      onClick={noShow}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-md border border-red-500 text-red-600 flex items-center gap-1 disabled:opacity-50"
                    >
                      <FaUserSlash /> No-show
                    </button>
                  )}
                </div>
                {noCodeOpen && (
                  <NoCodeHandover
                    order={selected}
                    manages={manages}
                    busy={busy}
                    onCancel={() => setNoCodeOpen(false)}
                    onSubmit={collectWithoutCode}
                  />
                )}
                {data.noShowMinutes && (
                  <p className="text-xs opacity-70">
                    Not collected {data.noShowMinutes} minutes after its pick-up
                    time, it becomes a no-show by itself.
                  </p>
                )}
              </>
            )}
          </div>
        ) : (
          !done && (
            <p className="opacity-70 text-sm text-center mt-10">
              Scan the customer&apos;s code, or pick an order to see it.
            </p>
          )
        )}
      </div>
    </div>
  );
};

export default OnlineOrdersTab;
