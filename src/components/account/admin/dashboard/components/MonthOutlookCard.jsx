'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaBinoculars } from 'react-icons/fa';
import { fetchMonthOutlookService } from '@/services/reportServices';
import { usePlan } from '@/utilities/planFeatures';
import { formatMoney } from '../../reports/reportFormat';

/*
  Dashboard (Premium: 'profit_insights'): where this month is heading. What was sold so far, and
  the forecast for the days left (Profit reports > Margin forecast's method), against last month.
*/
const ADMIN_REPORT = '/pages/account/admin/reports/profit';
const UP = '#16A34A';
const DOWN = '#DC2626';
const pct = (v) =>
  `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;

const Change = ({ value, name }) => {
  if (value === null || value === undefined) return null;
  const up = value > 0;
  return (
    <span className="text-xs text-text-gray">
      {Math.abs(value) >= 0.05 && (
        <span style={{ color: up ? UP : DOWN }} aria-hidden>
          {up ? '▲' : '▼'}{' '}
        </span>
      )}
      {up ? '+' : ''}
      {pct(value)} on {name}
    </span>
  );
};

// reportLink: the Profit reports of this side (admin or manager)
const MonthOutlookCard = ({ reportLink = ADMIN_REPORT }) => {
  const plan = usePlan();
  const allowed = plan.has('profit_insights');
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!allowed) return undefined;
    let live = true;
    fetchMonthOutlookService().then((response) => {
      if (live) setData(response.data || null);
    });
    return () => {
      live = false;
    };
  }, [allowed]);

  if (!allowed || !data) return null;
  const money = (v) => formatMoney(v, data.currency);
  const e = data.expected;
  const done =
    e.sales > 0
      ? Math.min(100, Math.max(0, (data.soFar.sales / e.sales) * 100))
      : 0;

  return (
    <section
      aria-label={`${data.month.name} outlook`}
      className="mx-3 md:mx-6 mt-4 rounded-xl bg-white border border-gray-border shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-gray-border">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <FaBinoculars className="text-brand-blue" aria-hidden />
          {data.month.name}: where it&apos;s heading
        </h2>
        <span className="text-xs text-text-gray">
          {data.month.daysLeft} day{data.month.daysLeft === 1 ? '' : 's'} left
        </span>
      </div>
      <div className="px-4 py-3 flex flex-col gap-3">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs text-text-gray">Sales, expected</span>
            <span className="text-lg md:text-xl font-bold truncate">
              {money(e.sales)}
            </span>
            <span className="text-xs text-text-gray truncate">
              {money(e.low.sales)} to {money(e.high.sales)}
            </span>
            <Change
              value={data.change.sales}
              name={data.lastMonth.name.split(' ')[0]}
            />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs text-text-gray">
              Gross profit, expected
            </span>
            <span className="text-lg md:text-xl font-bold truncate">
              {money(e.profit)}
            </span>
            <span className="text-xs text-text-gray truncate">
              {money(e.low.profit)} to {money(e.high.profit)}
            </span>
            <Change
              value={data.change.profit}
              name={data.lastMonth.name.split(' ')[0]}
            />
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-xs text-text-gray">Margin, expected</span>
            <span className="text-lg md:text-xl font-bold">
              {e.margin === null ? '-' : pct(e.margin)}
            </span>
            <span className="text-xs text-text-gray">
              {data.lastMonth.name}:{' '}
              {data.lastMonth.margin === null
                ? '-'
                : pct(data.lastMonth.margin)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <div
            className="h-2.5 w-full rounded-full bg-blue-100 overflow-hidden"
            role="img"
            aria-label={`${pct(done)} of the expected sales made so far`}
          >
            <div
              className="h-full rounded-full bg-brand-blue"
              style={{ width: `${done}%` }}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs text-text-gray">
            <span>
              <span className="font-semibold text-text-black">
                {money(data.soFar.sales)}
              </span>{' '}
              sold so far
            </span>
            <span>about {money(data.rest.sales)} to come</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-gray border-t border-gray-border pt-2">
          <span>
            From the last 8 weeks&apos; sales and today&apos;s batch costs; the
            range is about 80% likely.
          </span>
          <Link
            href={`${reportLink}?tab=margin-forecast`}
            className="text-brand-blue hover:underline"
          >
            Margin forecast
          </Link>
        </div>
      </div>
    </section>
  );
};

export default MonthOutlookCard;
