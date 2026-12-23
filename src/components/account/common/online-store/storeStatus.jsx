'use client';
import React from 'react';

// A branch's store, as the overview and the branch page show it
export const STATUS = {
  off: { label: 'Off', className: 'bg-gray-100 text-text-gray' },
  not_ready: { label: 'Not ready', className: 'bg-amber-100 text-amber-800' },
  live: { label: 'Live', className: 'bg-green-100 text-brand-green' },
};
export const MISSING = {
  link: 'No store link',
  products: 'No products listed',
  payout: 'No bank account for payouts',
  hours: 'Closed every day',
};
export const StatusBadge = ({ status }) => {
  const s = STATUS[status] || STATUS.off;
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${s.className}`}
    >
      {s.label}
    </span>
  );
};

// the on / off switch used for the stores and the products
export const Switch = ({ on, disabled, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!on)}
    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40 ${on ? 'bg-brand-green' : 'bg-gray-300'}`}
  >
    <span
      className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-4' : 'translate-x-0.5'}`}
    />
  </button>
);
