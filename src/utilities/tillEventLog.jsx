'use client';
import { sendTillEventsService } from '@/services/tillEventServices';
import { itemGrossCost } from '@/components/account/seller/sales-point/cart/CartBillCalculationFunctions';

/*
  The till's log of what happened before a sale was paid, for the Pending orders and Voids reports
  (Backend Models/transactions/tillEventSchema.js):
    parked, restored, parkedDeleted, itemRemoved, quantityReduced, cartCleared, scheduledPutBack
  Each event is stamped when it happens (who, which branch and shift, what it was about) and kept
  on this device until the server has it, so it works offline and survives a reload. A re-sent
  event is not recorded twice (each has its own id).

  The sales point tells the log who is selling, where (setTillContext); then
  logTillEvent(kind, { cart, items, quantities }) from anywhere at the till.
*/
const KEY = 'smartco_till_events_v1';
const MAX_KEPT = 3000; // oldest dropped past this (a till offline for a very long time)
const BATCH = 200;
const EVERY = 60 * 1000;

let context = { branch: null, seller: null, shift: null, vatRate: 0 };
let flushing = false;
let timer = null;
let started = false;

const read = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
const write = (list) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX_KEPT)));
  } catch {
    // storage full: the log is not worth breaking the till for
  }
};
const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;

export const setTillContext = (next) => {
  context = { ...context, ...next };
};

// a cart line -> what the log keeps of it (quantity: how many it is about, the line's by default)
const lineOf = (item, quantity = item?.quantity) => {
  const all = Number(item?.quantity) || 1;
  const each = itemGrossCost(item, context.vatRate) / all;
  return {
    product: item?.product?._id || null,
    name: item?.product?.name || '',
    quantity: Number(quantity) || 0,
    price: r2(each),
  };
};

/*
  kind: one of the kinds above. cart: the cart (or parked order) it happened to, as it was
  before. items: the lines it was about (the whole cart when left out). quantity: for
  quantityReduced, how many were taken off the one line.
*/
export const logTillEvent = (kind, { cart, items, quantity } = {}) => {
  if (typeof window === 'undefined') return;
  if (!context.branch || !context.seller) return;
  const lines = (items || cart?.items || []).map((item) =>
    lineOf(item, kind === 'quantityReduced' ? quantity : item?.quantity)
  );
  const event = {
    id: newId(),
    kind,
    at: new Date().toISOString(),
    seller: context.seller,
    branch: context.branch,
    ...(context.shift ? { shift: context.shift } : {}),
    ...(cart?.orderId ? { orderId: cart.orderId } : {}),
    items: lines,
    value: r2(lines.reduce((s, l) => s + l.price * l.quantity, 0)),
    cartLines: cart?.items?.length || 0,
    fromScheduledOrder: Boolean(cart?.restoredFromScheduledOrder),
  };
  write([...read(), event]);
  clearTimeout(timer);
  timer = setTimeout(flushTillEvents, 2000);
};

// send what is waiting, a batch at a time; kept on the device when offline or on a server error
export const flushTillEvents = async () => {
  if (flushing || typeof window === 'undefined') return;
  if (!navigator.onLine || !sessionStorage.getItem('token')) return;
  flushing = true;
  try {
    for (;;) {
      const waiting = read();
      if (!waiting.length) break;
      const batch = waiting.slice(0, BATCH);
      const response = await sendTillEventsService(batch);
      // offline, signed out or the server failing: try again later. A 400 for the batch as a
      // whole cannot get better by re-sending it, so it is dropped (each event is checked on its
      // own on the server, so this is a malformed batch, not one bad event)
      if (response.error && response.status !== 400) break;
      const sent = new Set(batch.map((e) => e.id));
      write(read().filter((e) => !sent.has(e.id)));
    }
  } finally {
    flushing = false;
  }
};

// once per page: send on load, when back online, and every minute
export const startTillEventSync = () => {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('online', flushTillEvents);
  setInterval(flushTillEvents, EVERY);
  flushTillEvents();
};
