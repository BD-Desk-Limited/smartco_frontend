'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaUserClock } from 'react-icons/fa';
import { fetchShiftRemindersService } from '@/services/shiftServices';
import { useAccountArea } from '@/utilities/accountArea';

/*
  Dashboard: branches with shifts on where a usual shift should be running by now and none is
  open ("No shift open at Ikeja: Morning started at 08:00"); staff there cannot work until one is.
  Nothing shows when every branch is covered.
*/
const ShiftRemindersCard = () => {
  const { to } = useAccountArea();
  const [list, setList] = useState([]);
  useEffect(() => {
    let live = true;
    const check = () =>
      fetchShiftRemindersService().then((r) => {
        if (live && Array.isArray(r.data)) setList(r.data);
      });
    check();
    const id = setInterval(check, 5 * 60 * 1000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, []);
  if (!list.length) return null;
  return (
    <section
      aria-label="Shifts to open"
      className="mx-3 md:mx-6 mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col gap-2"
    >
      <h2 className="font-semibold text-amber-900 flex items-center gap-2">
        <FaUserClock /> No shift open
      </h2>
      <ul className="text-sm text-amber-900 flex flex-col gap-1">
        {list.map((r) => (
          <li key={r.branch._id}>
            <b>{r.branch.name}</b>: {r.name} started at {r.start}. Staff there
            cannot work until a shift is open.
          </li>
        ))}
      </ul>
      <Link
        href={to('/pages/account/admin/my-shifts')}
        className="self-start text-sm font-semibold text-brand-blue hover:underline"
      >
        Open a shift
      </Link>
    </section>
  );
};

export default ShiftRemindersCard;
