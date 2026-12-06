'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaClipboardCheck, FaExclamationTriangle } from 'react-icons/fa';
import {
  fetchSchedulesService,
  fetchStockTakesService,
} from '@/services/stockTakeServices';
import { useAccountArea } from '@/utilities/accountArea';
import { usePlan } from '@/utilities/planFeatures';

/*
  Dashboard: stock takes at the user's branches: counts overdue on the count schedule first, then
  the open ones (counting, or counted and waiting for review), then the last few posted. Each opens
  the stock take; "All stock takes" opens the list, where one is started.
*/
const STOCK_TAKE = '/pages/account/admin/stock-take';
const LIST = '/pages/account/admin/reports/inventory?tab=stock-reconciliation';
const POSTED_SHOWN = 3;
const OVERDUE_SHOWN = 4;
const OPEN = {
  counting: { label: 'Counting', className: 'bg-blue-100 text-brand-blue' },
  review: {
    label: 'Ready to review',
    className: 'bg-amber-100 text-amber-800',
  },
};
const when = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const Row = ({ take, to, right, detail }) => (
  <li>
    <Link
      href={to(`${STOCK_TAKE}?id=${take._id}`)}
      className="flex items-center gap-3 px-4 py-2 hover:bg-gray-shadow10"
    >
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium truncate">
          {take.number} · {take.branch?.name}
          {take.listName ? ` · ${take.listName}` : ''}
        </span>
        <span className="block text-xs text-text-gray truncate">{detail}</span>
      </span>
      {right}
    </Link>
  </li>
);

const StockTakeCard = () => {
  const { to } = useAccountArea();
  const [takes, setTakes] = useState(null);
  const [overdue, setOverdue] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    let live = true;
    Promise.all([fetchStockTakesService(), fetchSchedulesService()]).then(
      ([r, s]) => {
        if (!live) return;
        if (r.error) setError(r.error);
        else setTakes(r.data || []);
        // a schedule that cannot be read is left out, not an error on the card
        setOverdue(
          (s.data || []).filter(
            (x) => x.state === 'overdue' || x.state === 'never'
          )
        );
      }
    );
    return () => {
      live = false;
    };
  }, []);

  const open = (takes || []).filter((t) => OPEN[t.status]);
  const posted = (takes || [])
    .filter((t) => t.status === 'posted')
    .slice(0, POSTED_SHOWN);

  return (
    <section
      aria-label="Stock takes"
      className="rounded-xl bg-white border border-gray-border shadow-sm flex flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-gray-border">
        <h2 className="flex items-center gap-2 font-semibold text-text-black">
          <FaClipboardCheck className="text-brand-blue" /> Stock takes
        </h2>
        <Link
          href={to(LIST)}
          className="text-xs text-brand-blue hover:underline"
        >
          All stock takes
        </Link>
      </div>
      {error && <p className="px-4 py-3 text-sm text-error">{error}</p>}
      {!error && !takes && (
        <p className="px-4 py-3 text-sm text-text-gray">Loading…</p>
      )}
      {takes && overdue.length > 0 && (
        <div className="px-4 pt-3 flex flex-col gap-1">
          <h3 className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-red-700">
            <FaExclamationTriangle /> Counts overdue
          </h3>
          <ul className="flex flex-col gap-0.5 text-sm">
            {overdue.slice(0, OVERDUE_SHOWN).map((x) => (
              <li key={x._id} className="flex justify-between gap-2">
                <span className="truncate">
                  {x.branch.name} · {x.what}
                </span>
                <span className="text-xs text-red-700 whitespace-nowrap">
                  {x.state === 'never'
                    ? 'never counted'
                    : `${x.daysLate} day${x.daysLate === 1 ? '' : 's'} late`}
                </span>
              </li>
            ))}
          </ul>
          {overdue.length > OVERDUE_SHOWN && (
            <Link
              href={to(LIST)}
              className="text-xs text-brand-blue hover:underline"
            >
              and {overdue.length - OVERDUE_SHOWN} more
            </Link>
          )}
        </div>
      )}
      {takes && (
        <>
          {open.length === 0 ? (
            <p className="px-4 pt-3 text-sm text-text-gray">
              No stock take open.{' '}
              <Link href={to(LIST)} className="text-brand-blue hover:underline">
                Start one
              </Link>
            </p>
          ) : (
            <ul className="divide-y divide-gray-border">
              {open.map((t) => (
                <Row
                  key={t._id}
                  take={t}
                  to={to}
                  detail={`Started ${when(t.startedAt)} · ${t.countedMaterials} item${
                    t.countedMaterials === 1 ? '' : 's'
                  } counted`}
                  right={
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${OPEN[t.status].className}`}
                    >
                      {OPEN[t.status].label}
                    </span>
                  }
                />
              ))}
            </ul>
          )}
          {posted.length > 0 && (
            <>
              <h3 className="px-4 pt-3 text-xs font-semibold uppercase tracking-wide text-text-gray">
                Last posted
              </h3>
              <ul className="divide-y divide-gray-border pb-1">
                {posted.map((t) => (
                  <Row
                    key={t._id}
                    take={t}
                    to={to}
                    detail={`Posted ${when(t.postedAt)} · ${t.countedMaterials} counted`}
                    right={
                      <span
                        className={`text-xs font-semibold ${t.totals?.changed ? 'text-amber-800' : 'text-green-700'}`}
                      >
                        {t.totals?.changed
                          ? `${t.totals.changed} corrected`
                          : 'All matched'}
                      </span>
                    }
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
};

// shown only when the company's plan has stock_takes (or while the plan loads)
const StockTakeCardOnPlan = () => {
  const plan = usePlan();
  return plan.name && !plan.has('stock_takes') ? null : <StockTakeCard />;
};

export default StockTakeCardOnPlan;
