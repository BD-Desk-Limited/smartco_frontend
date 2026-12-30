'use client';
import React from 'react';
import { FaTimes, FaUserShield } from 'react-icons/fa';

/*
  "No code?" at the till (backend onlineOrderTillController.collectNoCode): a ready order handed
  over without its collection code (lost, the receipt didn't print, phone off). First the cashier
  asks the customer their name and what they ordered, then checks it against the order; a manager
  or admin approves: the one signed in here, or one who types their staff ID and sales point PIN.
  Kept on the order and counted on the cashier's scorecard.
*/
export const NO_CODE_REASONS = [
  { value: 'receipt_lost', label: 'Receipt or code lost' },
  { value: 'printer_failed', label: 'The receipt didn’t print' },
  { value: 'phone_died', label: 'Their phone is off' },
  { value: 'other', label: 'Other' },
];

const input =
  'w-full p-2 rounded-md border-2 border-gray-300 text-text-black bg-white';

const NoCodeHandover = ({ order, manages, busy, onCancel, onSubmit }) => {
  const [step, setStep] = React.useState('ask'); // ask | check
  const [reason, setReason] = React.useState('receipt_lost');
  const [note, setNote] = React.useState('');
  const [staffId, setStaffId] = React.useState('');
  const [pin, setPin] = React.useState('');

  const submit = (e) => {
    e.preventDefault();
    onSubmit({
      reason,
      note: note.trim(),
      ...(manages ? {} : { approver: { staffId: staffId.trim(), pin } }),
    });
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hand over without a code"
    >
      <div className="w-full max-w-md rounded-xl bg-white text-text-black p-5 flex flex-col gap-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">No code?</h2>
            <p className="text-sm text-text-gray">
              {order.orderNumber} · a manager or admin approves this.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-2 text-text-gray"
            aria-label="Close"
          >
            <FaTimes />
          </button>
        </div>

        {step === 'ask' ? (
          <>
            <ol className="list-decimal pl-5 text-sm flex flex-col gap-1">
              <li>
                Ask the customer their <b>name</b> and <b>what they ordered</b>,
                before you look at the order.
              </li>
              <li>Then check what they said against the order.</li>
            </ol>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-3 py-2 rounded-md border border-gray-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setStep('check')}
                className="px-3 py-2 rounded-md bg-brand-green text-white"
              >
                They told me: check it
              </button>
            </div>
          </>
        ) : (
          <form onSubmit={submit} className="flex flex-col gap-3">
            <div className="rounded-lg bg-gray-50 p-3 text-sm">
              <p className="font-semibold">
                {order.contact?.name || 'No name'}
              </p>
              <ul className="mt-1 list-disc pl-5">
                {(order.items || []).map((l, i) => (
                  <li key={i}>
                    {l.quantity} × {l.name}
                    {l.choices?.length
                      ? ` (${l.choices.map((c) => c.name).join(', ')})`
                      : ''}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-text-gray">
                Not what they said? Don&apos;t hand it over.
              </p>
            </div>
            <label className="text-sm flex flex-col gap-1">
              Why is there no code?
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className={input}
              >
                {NO_CODE_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm flex flex-col gap-1">
              Note {reason === 'other' ? '(needed)' : '(optional)'}
              <input
                value={note}
                maxLength={200}
                onChange={(e) => setNote(e.target.value)}
                required={reason === 'other'}
                className={input}
              />
            </label>
            {manages ? (
              <p className="text-xs flex items-center gap-2 text-text-gray">
                <FaUserShield className="text-brand-green" /> You approve it
                yourself (a manager or admin).
              </p>
            ) : (
              <fieldset className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3">
                <legend className="px-1 text-sm font-semibold flex items-center gap-1">
                  <FaUserShield className="text-brand-green" /> Manager or admin
                  approves
                </legend>
                <input
                  value={staffId}
                  onChange={(e) => setStaffId(e.target.value)}
                  placeholder="Their staff ID"
                  autoComplete="off"
                  required
                  className={input}
                />
                <input
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Their sales point PIN"
                  type="password"
                  inputMode="numeric"
                  autoComplete="off"
                  required
                  className={input}
                />
              </fieldset>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="px-3 py-2 rounded-md border border-gray-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-3 py-2 rounded-md bg-brand-green text-white disabled:opacity-50"
              >
                {busy ? 'Working…' : 'Hand over'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default NoCodeHandover;
