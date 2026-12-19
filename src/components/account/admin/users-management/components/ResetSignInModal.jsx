'use client';
import React from 'react';
import { FaTimes } from 'react-icons/fa';
import { resetSignInService } from '@/services/usersServices';

/*
  Reset a cashier's forgotten till PIN (cashiers only; managers and admins use Forgot password).
  The new PIN is emailed to the cashier only: the admin triggers it but never sees it. They are signed out everywhere. Why is
  required; it goes into the Permissions activity log.
*/
const ResetSignInModal = ({ user, onClose, onDone }) => {
  const what = 'PIN';
  const [reason, setReason] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [result, setResult] = React.useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await resetSignInService(user._id, reason.trim());
    setBusy(false);
    if (r.error) return setError(r.error);
    setResult({ ...r.data, message: r.message });
    onDone?.();
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 z-[80] flex items-center justify-center p-3"
      onClick={result ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Reset ${what}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-xl bg-white p-4 flex flex-col gap-3 text-sm text-text-black"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-bold text-base">
            Reset {user?.fullName}&apos;s {what}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-full hover:bg-gray-100"
          >
            <FaTimes />
          </button>
        </div>

        {!result ? (
          <form onSubmit={submit} className="flex flex-col gap-3">
            <p className="text-text-gray">
              A new 6-digit till PIN is made and emailed to them at{' '}
              {user?.email}. You do not see it. Their old {what} stops working
              and they are signed out on every device. This is recorded in the
              Permissions activity log.
            </p>
            <label className="flex flex-col gap-1 text-xs text-text-gray">
              Why
              <textarea
                autoFocus
                value={reason}
                maxLength={300}
                rows={2}
                onChange={(e) => setReason(e.target.value)}
                placeholder={`e.g. Forgot their ${what}`}
                className="rounded-md border border-gray-300 p-2 text-sm text-text-black"
              />
            </label>
            {error && (
              <p role="alert" className="text-red-600">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy || !reason.trim()}
                className="h-9 px-4 rounded-md bg-brand-green text-white font-semibold disabled:opacity-50"
              >
                Reset {what}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3 rounded-md border border-gray-300 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-brand-green">{result.message}</p>
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-md bg-brand-green text-white font-semibold self-start"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ResetSignInModal;
