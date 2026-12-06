'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaArrowRight, FaExchangeAlt } from 'react-icons/fa';
import { fetchTodayTransfersService } from '@/services/transferServices';
import { useAccountArea } from '@/utilities/accountArea';
import { usePlan } from '@/utilities/planFeatures';

/*
  Dashboard: stock transfers at the user's branches today (raised or received since midnight),
  and how many are waiting to be received. Each opens on the transfers page.
*/
const TRANSFERS = '/pages/account/admin/inter-branch-transfers';
const SHOWN = 6;
const TONE = {
  pending: 'bg-amber-100 text-amber-800',
  accepted: 'bg-green-100 text-green-800',
  disputed: 'bg-red-100 text-red-800',
  cancelled: 'bg-gray-100 text-gray-700',
};
const LABEL = {
  pending: 'On its way',
  accepted: 'Received',
  disputed: 'Disputed',
  cancelled: 'Cancelled',
};
const clock = (value) =>
  new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });

const TransfersTodayCard = () => {
  const { to } = useAccountArea();
  const [today, setToday] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    fetchTodayTransfersService(midnight).then((r) => {
      if (!live) return;
      if (r.error) setError(r.error);
      else setToday(r.data);
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <section
      aria-label="Stock transfers today"
      className="rounded-xl bg-white border border-gray-border shadow-sm flex flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-gray-border">
        <h2 className="flex items-center gap-2 font-semibold text-text-black">
          <FaExchangeAlt className="text-brand-blue" /> Stock transfers today
        </h2>
        <Link
          href={to(TRANSFERS)}
          className="text-xs text-brand-blue hover:underline"
        >
          All transfers
        </Link>
      </div>
      {error && <p className="px-4 py-3 text-sm text-error">{error}</p>}
      {!error && !today && (
        <p className="px-4 py-3 text-sm text-text-gray">Loading…</p>
      )}
      {today && (
        <>
          <p
            className={`px-4 pt-3 text-sm ${today.waiting ? 'text-amber-800 font-medium' : 'text-text-gray'}`}
          >
            {today.waiting
              ? `${today.waiting} transfer${today.waiting === 1 ? '' : 's'} waiting to be received`
              : 'Nothing waiting to be received'}
          </p>
          {today.transfers.length === 0 ? (
            <p className="px-4 py-3 text-sm text-text-gray">
              No transfers today.
            </p>
          ) : (
            <ul className="divide-y divide-gray-border">
              {today.transfers.slice(0, SHOWN).map((t) => (
                <li key={t._id}>
                  <Link
                    href={to(`${TRANSFERS}?id=${t._id}`)}
                    className="flex items-center gap-3 px-4 py-2 hover:bg-gray-shadow10"
                  >
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium truncate">
                        {t.fromBranch?.name}{' '}
                        <FaArrowRight className="inline text-[10px] text-text-gray" />{' '}
                        {t.toBranch?.name}
                      </span>
                      <span className="block text-xs text-text-gray truncate">
                        {t.transferID} · {t.itemCount} item
                        {t.itemCount === 1 ? '' : 's'} ·{' '}
                        {clock(
                          t.status === 'accepted' && t.acceptedAt
                            ? t.acceptedAt
                            : t.createdAt
                        )}
                      </span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[t.status] || ''}`}
                    >
                      {LABEL[t.status] || t.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {today.total > SHOWN && (
            <Link
              href={to(TRANSFERS)}
              className="block px-4 py-2 text-xs text-brand-blue hover:underline border-t border-gray-border"
            >
              and {today.total - SHOWN} more
            </Link>
          )}
        </>
      )}
    </section>
  );
};

// shown only when the company's plan has transfers (or while the plan loads)
const TransfersTodayCardOnPlan = () => {
  const plan = usePlan();
  return plan.name && !plan.has('transfers') ? null : <TransfersTodayCard />;
};

export default TransfersTodayCardOnPlan;
