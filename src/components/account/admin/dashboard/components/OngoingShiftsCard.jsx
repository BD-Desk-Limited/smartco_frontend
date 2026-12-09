'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaUserClock } from 'react-icons/fa';
import { fetchShiftsService } from '@/services/shiftServices';

/*
  Dashboard: the shifts running now at the branches this user runs shifts at, each a quick link
  into it in My shifts (sales open / ending / ended, how many on it, what waits: stock to issue or
  sign for, disputes, the opening stock to take over, a count in progress). Shows nothing when no
  shift is open (the "No shift open" reminder covers that) or shifts cannot be loaded.
    shiftsLink: My shifts on this side (admin or manager)
*/
const SALES = {
  open: { label: 'Selling', className: 'bg-green-100 text-green-800' },
  ending: { label: 'Sales ending', className: 'bg-amber-100 text-amber-800' },
  closed: { label: 'Sales ended', className: 'bg-red-100 text-red-800' },
};
const time = (value) =>
  value
    ? new Date(value).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const REFRESH_MS = 60 * 1000;

const waitingOn = (s) =>
  [
    s.issues?.pending ? `${s.issues.pending} to issue` : '',
    s.issues?.issued ? `${s.issues.issued} not signed for` : '',
    s.issues?.disputed ? `${s.issues.disputed} disputed` : '',
    s.opening?.handover === 'disputed'
      ? 'opening stock disputed'
      : s.opening?.handover === 'waiting'
        ? 'opening stock to confirm'
        : '',
    s.count?.status === 'counting' ? 'counting stock' : '',
  ].filter(Boolean);

const OngoingShiftsCard = ({
  shiftsLink = '/pages/account/admin/my-shifts',
}) => {
  const [shifts, setShifts] = useState(null);

  useEffect(() => {
    let live = true;
    const check = () =>
      fetchShiftsService({ status: 'open' }).then((r) => {
        if (live && Array.isArray(r.data)) setShifts(r.data);
      });
    check();
    const id = setInterval(check, REFRESH_MS);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);

  if (!shifts?.length) return null;

  return (
    <section
      aria-label="Ongoing shifts"
      className="mx-3 md:mx-6 mt-4 rounded-xl bg-white border border-gray-border shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-gray-border">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-text-black">
          <FaUserClock className="text-brand-blue" />
          Ongoing shifts ({shifts.length})
        </h2>
        <Link
          href={shiftsLink}
          className="text-xs text-brand-blue hover:underline"
        >
          My shifts
        </Link>
      </div>
      <ul className="divide-y divide-gray-border">
        {shifts.map((s) => {
          const sales = SALES[s.sales?.state] || SALES.open;
          const waits = waitingOn(s);
          return (
            <li key={s._id}>
              <Link
                href={`${shiftsLink}?shift=${s._id}`}
                className="flex items-center gap-3 px-4 py-2 hover:bg-gray-shadow10"
              >
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium truncate">
                    {s.name}{' '}
                    <span className="text-xs font-normal text-text-gray">
                      {s.number}
                    </span>
                  </span>
                  <span className="block text-xs text-text-gray truncate">
                    {s.branch?.name ? `${s.branch.name} · ` : ''}
                    since {time(s.openedAt)} · {s.members?.length || 0} on it
                  </span>
                  {waits.length > 0 && (
                    <span className="block text-xs text-red-700 truncate">
                      {waits.join(' · ')}
                    </span>
                  )}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${sales.className}`}
                >
                  {sales.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default OngoingShiftsCard;
