'use client';
import React, { useState } from 'react';
import { FaDoorOpen } from 'react-icons/fa';

/*
  Logging out with orders in hand: the order in the cart and the parked (pending) orders. The
  cashier decides for each: keep it on this till for when they are back, or delete it (logged
  for the Pending orders and Voids reports). A paid order cannot be deleted; a scheduled order in
  the cart is only put back (it stays scheduled).
  onDone({ cart: 'keep' | 'delete', parked: { [orderId]: 'keep' | 'delete' } })
*/
const isPaid = (order) =>
  order?.payment?.paymentStatus?.amountPaid > 0 ||
  order?.payment?.paymentStatus?.value === 'success';

const Choice = ({ value, onChange, locked, deleteLabel }) => (
  <div className="flex gap-1 shrink-0" role="group">
    {[
      { key: 'keep', label: 'Keep' },
      { key: 'delete', label: deleteLabel },
    ].map((o) => {
      const on = value === o.key;
      const off = locked && o.key === 'delete';
      return (
        <button
          key={o.key}
          type="button"
          disabled={off}
          aria-pressed={on}
          onClick={() => onChange(o.key)}
          className={`px-3 py-1.5 rounded-md text-sm border disabled:opacity-40 ${
            on
              ? o.key === 'delete'
                ? 'bg-red-600 border-red-600 text-white'
                : 'bg-brand-green border-brand-green text-white'
              : 'border-gray-border'
          }`}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);

const describe = (order) => {
  const lines = order?.items?.length || 0;
  const who = order?.linkedCustomer?.name;
  return `${lines} product line(s)${who ? ` · ${who}` : ''}`;
};

const LogoutOrdersModal = ({ cart, pendingOrders, onDone, onCancel, busy }) => {
  const hasCart = cart?.items?.length > 0;
  const [cartChoice, setCartChoice] = useState('keep');
  const [parked, setParked] = useState(() =>
    Object.fromEntries((pendingOrders || []).map((o) => [o.orderId, 'keep']))
  );
  const all = (choice) => {
    if (hasCart && (choice === 'keep' || !isPaid(cart))) setCartChoice(choice);
    setParked(
      Object.fromEntries(
        (pendingOrders || []).map((o) => [
          o.orderId,
          choice === 'delete' && isPaid(o) ? 'keep' : choice,
        ])
      )
    );
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-60 z-[90] flex items-center justify-center p-4"
      onClick={busy ? undefined : onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Orders in hand"
        onClick={(e) => e.stopPropagation()}
        className="bg-white text-text-black rounded-xl p-5 w-full max-w-lg max-h-[85vh] overflow-y-auto flex flex-col gap-4 text-sm"
      >
        <div>
          <h3 className="font-semibold text-base">You have orders in hand</h3>
          <p className="text-xs text-text-gray">
            Decide what happens to each before you log out. Kept orders stay on
            this till for you, for up to 2 hours.
          </p>
        </div>

        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => all('keep')}
            className="text-brand-blue hover:underline"
          >
            Keep all
          </button>
          <span aria-hidden>·</span>
          <button
            type="button"
            onClick={() => all('delete')}
            className="text-red-600 hover:underline"
          >
            Delete all
          </button>
        </div>

        <ul className="flex flex-col gap-2">
          {hasCart && (
            <li className="flex items-center justify-between gap-3 rounded-lg border border-gray-border p-3">
              <div>
                <p className="font-medium">In the cart</p>
                <p className="text-xs text-text-gray">
                  {describe(cart)}
                  {cart.restoredFromScheduledOrder &&
                    ' · scheduled order (put back, it stays scheduled)'}
                  {isPaid(cart) && ' · paid, cannot be deleted'}
                </p>
              </div>
              <Choice
                value={cartChoice}
                onChange={setCartChoice}
                locked={isPaid(cart)}
                deleteLabel={
                  cart.restoredFromScheduledOrder ? 'Put back' : 'Delete'
                }
              />
            </li>
          )}
          {(pendingOrders || []).map((o) => (
            <li
              key={o.orderId}
              className="flex items-center justify-between gap-3 rounded-lg border border-gray-border p-3"
            >
              <div>
                <p className="font-medium">
                  Parked{' '}
                  {o.pendTime
                    ? new Date(o.pendTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : ''}
                </p>
                <p className="text-xs text-text-gray">
                  {describe(o)}
                  {isPaid(o) && ' · paid, cannot be deleted'}
                </p>
              </div>
              <Choice
                value={parked[o.orderId] || 'keep'}
                onChange={(v) => setParked((p) => ({ ...p, [o.orderId]: v }))}
                locked={isPaid(o)}
                deleteLabel="Delete"
              />
            </li>
          ))}
        </ul>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-gray-border disabled:opacity-50"
          >
            Stay logged in
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onDone({ cart: cartChoice, parked })}
            className="px-4 py-2 rounded-lg bg-red-600 text-white flex items-center gap-2 disabled:opacity-50"
          >
            <FaDoorOpen />
            {busy ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LogoutOrdersModal;
