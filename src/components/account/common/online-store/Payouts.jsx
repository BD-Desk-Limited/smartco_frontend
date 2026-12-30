'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FaCheckCircle } from 'react-icons/fa';
import {
  checkPayoutAccountService,
  fetchPayoutBanksService,
  fetchPayoutHistoryService,
  removeBranchPayoutService,
  setBranchPayoutService,
  setCompanyPayoutService,
} from '@/services/onlineStoreServices';

/*
  Where online payments are paid out (backend: controllers/onlineStorePayoutController.js).
    CompanyPayout  the overview: the company account, used by every branch without its own
    BranchPayout   a branch's page: the account it is paid into, and (admins) its own account
    RefundsOwed    (in CompanyPayout) what the business owes SmartCo for refunds: Paystack takes
                   refunds on online orders from SmartCo's balance, so SmartCo takes them back out of
                   the business's next online orders (backend: utilities/refundRecovery.js)
  Admins only change accounts: pick the bank, type the number, the bank gives the name, the admin
  confirms it and only then is it saved (the server checks it with the bank again). Managers see
  only where their branch is paid, never the account.
*/
const btn =
  'rounded-lg border border-gray-border px-2 py-1 text-xs hover:bg-background-1 disabled:opacity-50';
const primary =
  'rounded-lg bg-brand-green text-white px-3 py-1.5 text-sm disabled:opacity-50';

export const accountText = (p) =>
  p ? `${p.bankName} ••••${p.accountLast4}` : '';

let banksCache = null;
const bankKey = (b) => `${b.code}|${b.name}`;

// find a bank by typing, pick it from the matches; once picked it shows as chosen, with Change
const BankPicker = ({ banks, bank, onPick, inputRef }) => {
  const [filter, setFilter] = useState('');
  const matches = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = banks || [];
    return q ? list.filter((b) => b.name.toLowerCase().includes(q)) : list;
  }, [banks, filter]);
  if (bank)
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-brand-green bg-green-50 px-3 py-2">
        <span className="flex items-center gap-2 font-medium">
          <FaCheckCircle className="text-brand-green" aria-hidden="true" />
          {bank.name}
        </span>
        <button
          type="button"
          className={btn}
          onClick={() => {
            setFilter('');
            onPick(null);
          }}
        >
          Change
        </button>
      </div>
    );
  return (
    <div className="flex flex-col gap-1">
      <input
        ref={inputRef}
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        onKeyDown={(e) => {
          // Enter picks the only (or first) match
          if (e.key === 'Enter') {
            e.preventDefault();
            if (matches.length) onPick(matches[0]);
          }
        }}
        placeholder={banks ? 'Type to find your bank' : 'Loading banks…'}
        aria-label="Find your bank"
        className="rounded-lg border border-gray-border px-2 py-1.5"
      />
      <ul
        role="listbox"
        aria-label="Banks"
        className="max-h-48 overflow-y-auto rounded-lg border border-gray-border divide-y divide-gray-border"
      >
        {!banks ? (
          <li className="px-3 py-2 text-text-gray">Loading banks…</li>
        ) : !matches.length ? (
          <li className="px-3 py-2 text-text-gray">No bank matches.</li>
        ) : (
          matches.map((b) => (
            <li key={bankKey(b)} role="option" aria-selected={false}>
              <button
                type="button"
                onClick={() => onPick(b)}
                className="w-full px-3 py-1.5 text-left hover:bg-background-1 focus:bg-background-1"
              >
                {b.name}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
};

// add or change an account: bank + number -> the name the bank has -> confirm -> save
const AccountModal = ({ title, note, onSave, onClose }) => {
  const [banks, setBanks] = useState(banksCache);
  const [loadError, setLoadError] = useState(null);
  const [bank, setBank] = useState(null); // { code, name }
  const [number, setNumber] = useState('');
  const [found, setFound] = useState(null); // { bankName, accountName, accountLast4 }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const firstRef = useRef(null);
  const numberRef = useRef(null);

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  useEffect(() => {
    if (banksCache) return;
    let alive = true;
    fetchPayoutBanksService().then((response) => {
      if (!alive) return;
      if (response.error) setLoadError(response.error);
      else {
        banksCache = response.data.banks;
        setBanks(banksCache);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  const digits = number.replace(/\D/g, '');
  const check = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const response = await checkPayoutAccountService(
      bank.code,
      digits,
      bank.name
    );
    setBusy(false);
    if (response.error) setError(response.error);
    else setFound(response.data);
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    const ok = await onSave({
      bankCode: bank.code,
      bankName: bank.name,
      accountNumber: digits,
      accountName: found.accountName,
    });
    setBusy(false);
    if (ok !== true) {
      setError(ok || 'Not saved.');
      setFound(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] bg-black/60 flex items-center justify-center p-4"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white w-full max-w-md max-h-[90dvh] rounded-md shadow-md flex flex-col overflow-hidden text-text-black"
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
      >
        <h1 className="bg-brand-blue text-text-white w-full py-3 px-4 text-center font-semibold">
          {title}
        </h1>
        <div className="flex flex-col gap-3 px-5 py-4 overflow-y-auto text-sm">
          {note && <p className="text-xs text-text-gray">{note}</p>}
          {loadError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 p-2 text-red-700">
              {loadError}
            </p>
          ) : !found ? (
            <form className="flex flex-col gap-3" onSubmit={check}>
              <div className="flex flex-col gap-1">
                <span className="font-medium">Bank</span>
                <BankPicker
                  banks={banks}
                  bank={bank}
                  inputRef={firstRef}
                  onPick={(b) => {
                    setBank(b);
                    setError(null);
                    if (b) setTimeout(() => numberRef.current?.focus(), 0);
                    else setTimeout(() => firstRef.current?.focus(), 0);
                  }}
                />
              </div>
              <label className="flex flex-col gap-1">
                <span className="font-medium">Account number</span>
                <input
                  ref={numberRef}
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={13}
                  placeholder="10 digits"
                  className="rounded-lg border border-gray-border px-2 py-1.5 tracking-wider"
                />
              </label>
              {error && <p className="text-red-700">{error}</p>}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className={btn}
                  disabled={busy}
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={primary}
                  disabled={busy || !bank || digits.length !== 10}
                >
                  {busy ? 'Checking…' : 'Check account'}
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-3">
              <p>Is this the account the money should go to?</p>
              <div className="rounded-lg border border-gray-border bg-background-1 p-3">
                <p className="text-base font-semibold">{found.accountName}</p>
                <p className="text-xs text-text-gray">
                  {found.bankName} ••••{found.accountLast4}
                </p>
              </div>
              {error && <p className="text-red-700">{error}</p>}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className={btn}
                  disabled={busy}
                  onClick={() => setFound(null)}
                >
                  No, go back
                </button>
                <button
                  type="button"
                  className={primary}
                  disabled={busy}
                  onClick={save}
                >
                  {busy ? 'Saving…' : 'Yes, use this account'}
                </button>
              </div>
            </div>
          )}
        </div>
        <footer className="bg-brand-blue h-3 w-full shrink-0" />
      </motion.div>
    </div>
  );
};

const ACTION = { set: 'Added', change: 'Changed', remove: 'Removed' };
const when = (at) =>
  new Date(at).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

// the last changes, loaded when opened
const PayoutHistory = ({ branch, version }) => {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetchPayoutHistoryService(branch).then((response) => {
      if (!alive) return;
      if (response.error) setError(response.error);
      else setRows(response.data.changes);
    });
    return () => {
      alive = false;
    };
  }, [open, branch, version]);
  return (
    <div className="text-xs">
      <button
        type="button"
        className="text-brand-blue hover:underline"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide changes' : 'Show changes'}
      </button>
      {open && (
        <div className="mt-2">
          {error ? (
            <p className="text-red-700">{error}</p>
          ) : !rows ? (
            <p className="text-text-gray">Loading…</p>
          ) : !rows.length ? (
            <p className="text-text-gray">No changes yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-gray-border">
              {rows.map((r) => (
                <li key={r._id} className="py-1.5">
                  <span className="font-medium">{ACTION[r.action]}</span>{' '}
                  {r.action === 'change'
                    ? `${accountText(r.before)} → ${accountText(r.after)}`
                    : accountText(r.after || r.before)}
                  <span className="block text-text-gray">
                    {r.by} · {when(r.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

const AccountCard = ({ payout }) => (
  <div className="rounded-lg border border-gray-border bg-background-1 p-3">
    <p className="font-semibold">{payout.accountName}</p>
    <p className="text-xs text-text-gray">{accountText(payout)}</p>
    {payout.held && (
      <p className="mt-1 text-xs font-medium text-amber-800">
        Payouts are on hold by SmartCo support. Contact support about it.
      </p>
    )}
  </div>
);

const naira = (v) =>
  `₦${Number(v || 0).toLocaleString('en-GB', { maximumFractionDigits: 2 })}`;
const ENTRY = {
  owed: 'Refunded by SmartCo',
  reversed: 'Refund failed: no longer owed',
  recovered: 'Taken back from an order',
  waived: 'Let go by SmartCo',
};
const SOURCE = {
  no_show: 'no-show',
  cancelled: 'customer cancelled',
  refunded: 'order could not be booked',
  case: 'support refund',
};

// what the business owes SmartCo for refunds, and its history
const RefundsOwed = ({ refunds }) => {
  const [open, setOpen] = useState(false);
  if (!refunds || !refunds.entries?.length) return null;
  return (
    <div className="rounded-lg border border-gray-border p-3 text-sm">
      <p className="font-semibold">Refunds owed to SmartCo</p>
      <p className="mt-1 text-xs leading-snug text-text-gray">
        When an online order is refunded, Paystack takes the refund from
        SmartCo’s account, not yours. SmartCo takes it back out of your next
        online orders, so it comes off what reaches your bank. Paystack keeps
        its charge on a refunded payment; who pays it depends on why it was
        refunded (see the terms).
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-background-1 p-2">
          <p className="text-xs text-text-gray">Owed</p>
          <p className="font-semibold">{naira(refunds.owed)}</p>
        </div>
        <div className="rounded-lg bg-background-1 p-2">
          <p className="text-xs text-text-gray">Taken back</p>
          <p className="font-semibold">
            {naira(refunds.recovered + refunds.waived)}
          </p>
        </div>
        <div className="rounded-lg bg-background-1 p-2">
          <p className="text-xs text-text-gray">Still due</p>
          <p className="font-semibold">{naira(refunds.due)}</p>
        </div>
      </div>
      <button
        type="button"
        className="mt-2 text-xs text-brand-blue hover:underline"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Hide history' : 'Show history'}
      </button>
      {open && (
        <ul className="mt-2 flex flex-col divide-y divide-gray-border text-xs">
          {refunds.entries.map((e, i) => (
            <li key={i} className="flex gap-2 py-1.5">
              <span className="flex-1">
                <span className="font-medium">{ENTRY[e.kind] || e.kind}</span>
                {e.orderNumber ? ` · order ${e.orderNumber}` : ''}
                {e.kind === 'owed' && SOURCE[e.source]
                  ? ` · ${SOURCE[e.source]}`
                  : ''}
                <span className="block text-text-gray">{when(e.at)}</span>
              </span>
              <span className="font-semibold">
                {e.kind === 'owed' ? '' : '−'}
                {naira(e.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// what comes off each payment: Paystack's service charge, and SmartCo's fee when it has one
// (smartcoFeePercent from the server; 0 today)
const payoutNote = (feePercent) =>
  `Payments go into this account automatically, less Paystack’s service charge${
    feePercent > 0
      ? ` and SmartCo’s ${feePercent}% fee (given back on anything refunded)`
      : '. SmartCo takes no fee'
  }. Only the last 4 digits are stored.`;

// the overview's Payouts tab: the company account (admins)
export const CompanyPayout = ({
  payout,
  refunds,
  feePercent = 0,
  confirm,
  onSaved,
}) => {
  const [editing, setEditing] = useState(false);
  const [version, setVersion] = useState(0);
  const open = async () => {
    if (payout) {
      const yes = await confirm({
        title: 'Change the bank account',
        message:
          'Online payments will go to the new account once it is saved. Payments already on their way still go to the old one.',
        confirmText: 'Change it',
      });
      if (!yes) return;
    }
    setEditing(true);
  };
  return (
    <>
      <div className="flex flex-col gap-3 p-3">
        <p className="text-xs text-text-gray">
          The company account is used by every branch that doesn’t bank
          separately. A branch can have its own account on its page.{' '}
          {payoutNote(feePercent)}
        </p>
        {payout ? (
          <AccountCard payout={payout} />
        ) : (
          <p className="text-sm">
            No account yet: branches without their own account can’t go live.
          </p>
        )}
        <div>
          <button type="button" className={primary} onClick={open}>
            {payout ? 'Change account' : 'Add bank account'}
          </button>
        </div>
        <PayoutHistory version={version} />
        <RefundsOwed refunds={refunds} />
      </div>
      {editing && (
        <AccountModal
          title={
            payout ? 'Change the company account' : 'Add the company account'
          }
          note={payoutNote(feePercent)}
          onClose={() => setEditing(false)}
          onSave={async (body) => {
            const response = await setCompanyPayoutService(body);
            if (response.error) return response.error;
            setEditing(false);
            setVersion((v) => v + 1);
            onSaved(response.data, response.message);
            return true;
          }}
        />
      )}
    </>
  );
};

// a branch's Payouts tab: where it is paid; admins give it its own account or take it off
export const BranchPayout = ({
  branch,
  canManage,
  companyHasPayout,
  feePercent = 0,
  confirm,
  onSaved,
}) => {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);
  const own = branch.paidTo === 'branch';
  const where = own
    ? 'This branch’s own account'
    : branch.paidTo === 'company'
      ? 'The company account'
      : 'Not set up yet';

  const startEdit = async () => {
    if (own) {
      const yes = await confirm({
        title: 'Change the bank account',
        message: `Online payments at ${branch.name} will go to the new account once it is saved. Payments already on their way still go to the old one.`,
        confirmText: 'Change it',
      });
      if (!yes) return;
    }
    setEditing(true);
  };
  const backToCompany = async () => {
    const yes = await confirm({
      title: 'Use the company account',
      message: `Stop paying ${branch.name}’s online orders into its own account (${accountText(branch.payout)})? They will go to the company account instead${companyHasPayout ? '' : ', once it is added. Until then the store here can’t go live'}.`,
      confirmText: 'Use the company account',
      danger: true,
    });
    if (!yes) return;
    setBusy(true);
    setError(null);
    const response = await removeBranchPayoutService(branch._id);
    setBusy(false);
    if (response.error) {
      setError(response.error);
      return;
    }
    setVersion((v) => v + 1);
    onSaved(response.data, response.message);
  };

  return (
    <>
      <div className="flex flex-col gap-3 p-3">
        <p className="text-sm">
          Online orders here are paid into:{' '}
          <span className="font-medium">{where}</span>
        </p>
        {!canManage ? (
          <p className="text-xs text-text-gray">
            {branch.paidTo
              ? 'An admin manages the bank accounts.'
              : 'An admin adds the bank account. The store can’t go live until then.'}
          </p>
        ) : (
          <>
            {branch.payout && <AccountCard payout={branch.payout} />}
            {!branch.paidTo && (
              <p className="text-xs text-text-gray">
                Add the company account on the overview (All branches), or give
                this branch its own.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={primary}
                disabled={busy}
                onClick={startEdit}
              >
                {own
                  ? 'Change account'
                  : 'Use a separate account for this branch'}
              </button>
              {own && (
                <button
                  type="button"
                  className={btn}
                  disabled={busy || branch.payout?.held}
                  onClick={backToCompany}
                >
                  Go back to the company account
                </button>
              )}
            </div>
            {error && <p className="text-sm text-red-700">{error}</p>}
            <PayoutHistory branch={branch._id} version={version} />
          </>
        )}
      </div>
      {editing && (
        <AccountModal
          title={
            own
              ? `Change ${branch.name}’s account`
              : `An account for ${branch.name}`
          }
          note={`${branch.name}’s online orders will be paid here instead of the company account. ${payoutNote(feePercent)}`}
          onClose={() => setEditing(false)}
          onSave={async (body) => {
            const response = await setBranchPayoutService(branch._id, body);
            if (response.error) return response.error;
            setEditing(false);
            setVersion((v) => v + 1);
            onSaved(response.data, response.message);
            return true;
          }}
        />
      )}
    </>
  );
};
