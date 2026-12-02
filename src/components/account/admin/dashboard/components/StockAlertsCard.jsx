'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FaExclamationTriangle } from 'react-icons/fa';
import { fetchStockAlertsService } from '@/services/reportServices';
import { LevelPill } from '../../reports/components/inventory-reports/material-stock-levels/StockLevelsModal';

/*
  Dashboard: the items in a stock level that alerts right now (levels ticked "Alert me", see
  Inventory reports > Material Stock Levels), at the branches this user can see. Shows nothing when
  there are none (or they cannot be loaded).
*/
const SHOWN = 6;
const ADMIN_REPORT = '/pages/account/admin/reports/inventory';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en', { maximumFractionDigits: 2 });

// reportLink: the inventory report of this side (admin or manager)
const StockAlertsCard = ({ reportLink = ADMIN_REPORT }) => {
  const REPORT = reportLink;
  const [alerts, setAlerts] = useState(null);

  useEffect(() => {
    let live = true;
    fetchStockAlertsService().then((response) => {
      if (live) setAlerts(response.data || []);
    });
    return () => {
      live = false;
    };
  }, []);

  if (!alerts?.length) return null;

  return (
    <section
      aria-label="Critically low stock"
      className="mx-3 md:mx-6 mt-4 rounded-xl bg-white border border-red-200 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-red-100">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-red-800">
          <FaExclamationTriangle />
          Critically low stock ({alerts.length})
        </h2>
        <Link href={REPORT} className="text-xs text-brand-blue hover:underline">
          See stock levels
        </Link>
      </div>
      <ul className="divide-y divide-gray-border">
        {alerts.slice(0, SHOWN).map((a) => (
          <li key={a._id}>
            <Link
              href={`${REPORT}?branch=${a.branch._id}`}
              className="flex items-center gap-3 px-4 py-2 hover:bg-gray-shadow10"
            >
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium uppercase truncate">
                  {a.item.name}
                </span>
                <span className="block text-xs text-text-gray truncate">
                  {a.branch.name} ·{' '}
                  {a.stock <= 0
                    ? 'none left'
                    : `${fmt(a.stock)} ${a.unit || ''} left${
                        a.daysLeft > 0 ? `, about ${fmt(a.daysLeft)} days` : ''
                      }`}
                </span>
              </span>
              <LevelPill level={a.level} className="min-w-0 px-2" />
            </Link>
          </li>
        ))}
      </ul>
      {alerts.length > SHOWN && (
        <Link
          href={REPORT}
          className="block px-4 py-2 text-xs text-brand-blue hover:underline border-t border-gray-border"
        >
          and {alerts.length - SHOWN} more
        </Link>
      )}
    </section>
  );
};

export default StockAlertsCard;
