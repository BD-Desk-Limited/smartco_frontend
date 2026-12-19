'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaUserCheck } from 'react-icons/fa';
import { fetchStaffFlagsService } from '@/services/reportServices';
import { usePlan } from '@/utilities/planFeatures';

/*
  Dashboard (Pro: 'staff_reports'): the staff with something to talk about over the last 30 days:
  flags on the Cashier scorecard (a figure clearly worse than the branch median, or cash out by
  more than the flag amount), on the Production scorecard (kind 'production') and the Customer
  registrations watch list (kind 'customers', no score), each marked, most flags first. Managers:
  their branches only (the server). The server works it out ahead and refreshes it at most hourly, so the dashboard never waits for it.
  Shows nothing when nobody is flagged, or off the plan.
*/
const ADMIN_REPORT = '/pages/account/admin/reports/staff';
const SHOWN = 5;
const SHORT = {
  salesPerHour: 'Sales per hour',
  averageBasket: 'Basket',
  addOnRate: 'Add-ons',
  margin: 'Margin',
  withinTarget: 'Service',
  voidsPer100: 'Voids',
  lostParksPer100: 'Lost parked orders',
  discountShare: 'Discounts given',
  registeredPer100: 'Customers registered',
  cash: 'Cash',
  outputPerHour: 'Output per hour',
  offRecipe: 'Off the recipe',
  wasteShare: 'Production waste',
  onTime: 'Ready on time',
  rejectedShare: 'Batches rejected',
  expiredShare: 'Made then expired',
  countsCorrected: 'Station counts corrected',
  staffContact: 'Staff contact details on a customer',
  sameDay: 'Customer on many orders in a day',
  oneCashier: 'Customer served almost only by them, using rewards',
  neverBack: 'Sign-ups that never came back',
};
// what each entry comes from: its tag, and the report tab it opens
const KIND = {
  cashier: {
    label: 'Cashier',
    tone: 'bg-gray-shadow10 text-text-gray',
    tab: 'cashier-scorecard',
    report: 'Cashier scorecard',
  },
  production: {
    label: 'Production',
    tone: 'bg-amber-50 text-amber-800',
    tab: 'production-scorecard',
    report: 'Production scorecard',
  },
  customers: {
    label: 'Customers',
    tone: 'bg-blue-50 text-blue-800',
    tab: 'customer-registrations',
    report: 'Customer registrations',
  },
};
const kindOf = (k) => KIND[k] || KIND.cashier;

// reportLink: the Staff reports of this side (admin or manager)
const StaffFlagsCard = ({ reportLink = ADMIN_REPORT }) => {
  const plan = usePlan();
  const allowed = plan.has('staff_reports');
  const [data, setData] = useState(null);

  // read what the server has worked out; being worked out for the first time: look again shortly
  useEffect(() => {
    if (!allowed) return undefined;
    let live = true;
    let timer = null;
    let tries = 0;
    const load = () =>
      fetchStaffFlagsService().then((response) => {
        if (!live) return;
        if (response.data?.status === 'pending' && tries < 3) {
          tries += 1;
          timer = setTimeout(load, 20000);
          return;
        }
        setData(response.data?.status === 'ready' ? response.data : null);
      });
    load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [allowed]);

  const flagged = data?.flagged || [];
  if (!allowed || !flagged.length) return null;
  const linkOf = (kind) => `${reportLink}?tab=${kindOf(kind).tab}`;
  const people = new Set(flagged.map((r) => r.seller)).size;
  const kinds = new Set(flagged.map((r) => r.kind || 'cashier'));
  const branches = data.branches || 1;

  return (
    <section
      aria-label="Staff with something to talk about"
      className="mx-3 md:mx-6 mt-4 rounded-xl bg-white border border-red-200 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-red-100">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-red-800">
          <FaUserCheck aria-hidden />
          Staff with something to talk about
        </h2>
        <span className="text-xs text-text-gray">
          Last 30 days · {people} {people === 1 ? 'person' : 'people'}
        </span>
      </div>
      <ul className="divide-y divide-gray-border">
        {flagged.slice(0, SHOWN).map((r) => (
          <li key={r.key}>
            <Link
              href={linkOf(r.kind)}
              className="flex items-start gap-3 px-4 py-2 hover:bg-gray-shadow10"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium truncate">
                  {r.name}
                  <span
                    className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-medium align-middle ${kindOf(r.kind).tone}`}
                  >
                    {kindOf(r.kind).label}
                  </span>
                  {branches > 1 && (
                    <span className="font-normal text-text-gray">
                      {' '}
                      · {r.branchName}
                    </span>
                  )}
                </span>
                <span className="block text-xs text-text-gray truncate">
                  {r.flags
                    .map((f) => `${SHORT[f.key] || f.label}: ${f.why}`)
                    .join(' · ')}
                </span>
              </span>
              {r.kind !== 'customers' && (
                <span className="text-right shrink-0">
                  <span className="block text-sm font-semibold">
                    {r.score ?? '-'}
                  </span>
                  <span className="block text-xs text-text-gray">score</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-gray-border text-xs">
        <span className="text-text-gray">
          {flagged.length > SHOWN
            ? `and ${flagged.length - SHOWN} more · `
            : ''}
          Scores: 50 is the median.
        </span>
        <span className="flex gap-3">
          {[...kinds].map((k) => (
            <Link
              key={k}
              href={linkOf(k)}
              className="text-brand-blue hover:underline"
            >
              {kindOf(k).report}
            </Link>
          ))}
        </span>
      </div>
    </section>
  );
};

export default StaffFlagsCard;
