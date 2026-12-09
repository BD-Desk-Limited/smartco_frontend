'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaHourglassHalf } from 'react-icons/fa';
import { fetchExpiringBatchesService } from '@/services/reportServices';

/*
  Dashboard: batches with stock left that have expired or expire within 7 days, at the branches
  this user can see, soonest first (use them first, or record them as waste). Shows nothing when
  there are none (or they cannot be loaded).
    reportLink: the inventory report of this side (admin or manager)
*/
const SHOWN = 6;
const ADMIN_REPORT = '/pages/account/admin/reports/inventory';
const fmt = (n) =>
  Number(n || 0).toLocaleString('en', { maximumFractionDigits: 2 });
const day = (value) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
const whenText = (d) =>
  d < -1
    ? `expired ${-d} days ago`
    : d === -1
      ? 'expired yesterday'
      : d === 0
        ? 'expires today'
        : d === 1
          ? 'expires tomorrow'
          : `expires in ${d} days`;

const ExpiringStockCard = ({ reportLink = ADMIN_REPORT }) => {
  const [batches, setBatches] = useState(null);

  useEffect(() => {
    let live = true;
    fetchExpiringBatchesService().then((r) => {
      if (live) setBatches(r.data || []);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!batches?.length) return null;
  const expired = batches.filter((b) => b.daysLeft < 0).length;

  return (
    <section
      aria-label="Stock close to expiry"
      className="mx-3 md:mx-6 mt-4 rounded-xl bg-white border border-amber-200 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-amber-100">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
          <FaHourglassHalf />
          Close to expiry ({batches.length})
          {expired > 0 && (
            <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[11px]">
              {expired} expired
            </span>
          )}
        </h2>
        <Link
          href={reportLink}
          className="text-xs text-brand-blue hover:underline"
        >
          See stock
        </Link>
      </div>
      <ul className="divide-y divide-gray-border">
        {batches.slice(0, SHOWN).map((b) => (
          <li key={b._id}>
            <Link
              href={`${reportLink}?branch=${b.branch._id}`}
              className="flex items-center gap-3 px-4 py-2 hover:bg-gray-shadow10"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium uppercase truncate">
                  {b.material.name}
                </span>
                <span className="block text-xs text-text-gray truncate">
                  {b.branch.name} · batch {b.batchNumber} · {fmt(b.balance)}{' '}
                  {b.material.unit} left
                </span>
              </span>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold text-right ${b.daysLeft < 0 ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}
                title={day(b.expiryDate)}
              >
                {whenText(b.daysLeft)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {batches.length > SHOWN && (
        <Link
          href={reportLink}
          className="block px-4 py-2 text-xs text-brand-blue hover:underline border-t border-gray-border"
        >
          and {batches.length - SHOWN} more
        </Link>
      )}
    </section>
  );
};

export default ExpiringStockCard;
