'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaArrowUp } from 'react-icons/fa';
import { fetchCostAlertsService } from '@/services/reportServices';
import { usePlan } from '@/utilities/planFeatures';
import { formatMoney } from '../../reports/reportFormat';

/*
  Dashboard (Premium: 'profit_insights'): supplier cost and tax rises of the last 14 days that take
  something worth noticing from the margin, worst first, each worth so much a month at today's
  sales (Profit reports > Price-change impact). Shows nothing when there are none, or off the plan.
*/
const ADMIN_REPORT = '/pages/account/admin/reports/profit';
const KIND = {
  cost: 'Supplier cost',
  vat: 'Tax rate',
  productTax: 'Product tax',
};
const day = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const what = (e, money) => {
  if (e.kind === 'cost') {
    return `${money(e.from)} → ${money(e.to)} (+${e.change}%)`;
  }
  return `${e.from}% → ${e.to}%`;
};

// reportLink: the Profit reports of this side (admin or manager)
const CostAlertsCard = ({ reportLink = ADMIN_REPORT }) => {
  const plan = usePlan();
  const allowed = plan.has('profit_insights');
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!allowed) return undefined;
    let live = true;
    fetchCostAlertsService().then((response) => {
      if (live) setData(response.data || null);
    });
    return () => {
      live = false;
    };
  }, [allowed]);

  if (!allowed || !data?.events?.length) return null;
  const money = (v) => formatMoney(v, data.currency);
  const link = `${reportLink}?tab=price-changes`;

  return (
    <section
      aria-label="Costs that went up"
      className="mx-3 md:mx-6 mt-4 rounded-xl bg-white border border-amber-300 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-amber-100">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
          <FaArrowUp aria-hidden />
          Costs that went up, last {data.days} days
        </h2>
        <span className="text-xs text-text-gray">
          <span className="font-semibold text-text-black">
            -{money(Math.abs(data.total))}
          </span>{' '}
          a month off your margin
        </span>
      </div>
      <ul className="divide-y divide-gray-border">
        {data.events.map((e) => (
          <li key={`${e.kind}${e.at}${e.name}`}>
            <Link
              href={link}
              className="flex items-start gap-3 px-4 py-2 hover:bg-gray-shadow10"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium truncate">
                  {e.name}{' '}
                  <span className="font-normal text-text-gray">
                    · {KIND[e.kind]}
                  </span>
                </span>
                <span className="block text-xs text-text-gray truncate">
                  {what(e, money)} on {day(e.at)} ·{' '}
                  {e.branches.map((b) => b.name).join(', ')}
                </span>
                {e.top.length > 0 && (
                  <span className="block text-xs text-text-gray truncate">
                    {e.products} product{e.products === 1 ? '' : 's'}:{' '}
                    {e.top.join(', ')}
                    {e.products > e.top.length ? '…' : ''}
                  </span>
                )}
              </span>
              <span className="text-right shrink-0">
                <span className="block text-sm font-semibold">
                  <span className="text-red-600" aria-hidden>
                    ▼{' '}
                  </span>
                  -{money(Math.abs(e.impact))}
                </span>
                <span className="block text-xs text-text-gray">a month</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-gray-border text-xs">
        <span className="text-text-gray">
          At today&apos;s sales. Reprice, or look for a cheaper supplier.
        </span>
        <Link href={link} className="text-brand-blue hover:underline">
          {data.more > 0 ? `and ${data.more} more · ` : ''}Price-change impact
        </Link>
      </div>
    </section>
  );
};

export default CostAlertsCard;
