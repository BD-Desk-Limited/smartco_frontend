'use client';
import React, { useState } from 'react';
import { useAuth } from '@/contexts/authContext';
import useEscapeToClose from '../ui/useEscapeToClose';
import {
  requestDataService,
  deactivateCompanyService,
} from '@/services/subscriptionServices';
import { formatPlanDate } from './subscriptionFormat';

/*
  Super admin only: ask us for a copy of the business data (emails support), and deactivate the
  company (moved here from the sidebar). Deactivating signs everyone out of the company, and
  only the super admin can sign in again, to reactivate it (ReactivateAccount) or ask for the data.
*/
const AccountActions = ({ data, companyName }) => {
  const { user, logOut } = useAuth();
  const [message, setMessage] = useState('');
  const [request, setRequest] = useState({ busy: false, result: null });
  const [lastRequestAt, setLastRequestAt] = useState(data.lastDataRequestAt);
  const [confirming, setConfirming] = useState(false);

  if (!data.canRequestData && !data.canDeactivate) return null;

  const sendRequest = async () => {
    setRequest({ busy: true, result: null });
    const response = await requestDataService(message.trim());
    setRequest({
      busy: false,
      result: response.error
        ? { error: true, text: response.error }
        : { error: false, text: response.message },
    });
    if (!response.error) {
      setMessage('');
      setLastRequestAt(response.data?.lastDataRequestAt || new Date());
    }
  };

  const locked = data.access.status === 'locked';

  return (
    <section className="bg-white rounded-xl p-4 md:p-6 flex flex-col gap-6">
      {data.canRequestData && (
        <div className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold text-text-black">
            Your business data
          </h2>
          <p className="text-sm text-text-gray">
            {locked
              ? 'Your account is closed to everything but this page. You can still get a copy of all the data we keep about your business: send us a request and our support team will reply by email.'
              : 'You can ask for a copy of all the data we keep about your business at any time. Our support team will reply by email.'}
          </p>
          {lastRequestAt && (
            <p className="text-xs text-text-gray">
              Last request sent on {formatPlanDate(lastRequestAt)}.
            </p>
          )}
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="Anything we should know (optional), e.g. the format you need"
            aria-label="Message to support"
            className="w-full rounded-md border border-gray-shadow10 p-2 text-sm"
          />
          <div className="flex flex-row items-center gap-3 flex-wrap">
            <button
              type="button"
              disabled={request.busy}
              onClick={sendRequest}
              className="px-4 py-2 rounded-md bg-brand-blue text-white text-sm hover:opacity-90 disabled:opacity-50"
            >
              {request.busy ? 'Sending…' : 'Request my data'}
            </button>
            {request.result && (
              <p
                role="status"
                className={`text-sm ${request.result.error ? 'text-red-700' : 'text-green-800'}`}
              >
                {request.result.text}
              </p>
            )}
          </div>
        </div>
      )}

      {data.canDeactivate && (
        <div className="flex flex-col gap-2 border-t border-gray-shadow10 pt-6">
          <h2 className="text-lg font-semibold text-red-700">
            Deactivate account
          </h2>
          <p className="text-sm text-text-gray">
            Closes the business account for everyone, stops automatic renewal
            and signs you out. Your business data is kept for{' '}
            {data.dataRetentionDays} days, and you can ask us for a copy of it
            at any time in those days. Only you can sign in again, to reactivate
            the account if you come back.
          </p>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="self-start px-4 py-2 rounded-md border border-red-300 text-red-700 text-sm hover:bg-red-50"
          >
            Deactivate account
          </button>
        </div>
      )}

      {confirming && (
        <DeactivateDialog
          companyName={companyName}
          retentionDays={data.dataRetentionDays}
          onClose={() => setConfirming(false)}
          onDeactivate={async () => {
            const response = await deactivateCompanyService(user.company);
            if (!response.error) logOut();
            return response;
          }}
        />
      )}
    </section>
  );
};

// asks for the company name to be typed, so it cannot be done by a stray click
const DeactivateDialog = ({
  companyName,
  retentionDays,
  onClose,
  onDeactivate,
}) => {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEscapeToClose(onClose, !busy);

  const expected = (companyName || 'DEACTIVATE').trim();
  const matches = typed.trim().toLowerCase() === expected.toLowerCase();

  const submit = async () => {
    setBusy(true);
    setError(null);
    const response = await onDeactivate();
    if (response.error) {
      setBusy(false);
      setError(response.error);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/40 flex items-center justify-center p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="deactivate-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl w-full max-w-md p-5 flex flex-col gap-3"
      >
        <h2
          id="deactivate-title"
          className="text-lg font-semibold text-red-700"
        >
          Deactivate {companyName || 'this account'}?
        </h2>
        <p className="text-sm text-text-gray">
          Everyone is signed out and only you can sign in again, to reactivate
          it or request a copy of your data. Your data is kept for the next{' '}
          {retentionDays} days, then deleted. Time left on a paid plan keeps
          running and is not refunded. Type <strong>{expected}</strong> to
          confirm.
        </p>
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          aria-label="Type the company name to confirm"
          className="w-full rounded-md border border-gray-shadow10 p-2 text-sm"
          autoFocus
        />
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex flex-row justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 rounded-md border border-gray-shadow10 text-sm"
          >
            Keep account
          </button>
          <button
            type="button"
            disabled={!matches || busy}
            onClick={submit}
            className="px-4 py-2 rounded-md bg-red-600 text-white text-sm disabled:opacity-50"
          >
            {busy ? 'Deactivating…' : 'Deactivate'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccountActions;
