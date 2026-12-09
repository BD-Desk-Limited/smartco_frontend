import React, { useState } from 'react';
import { FaArrowLeft, FaChartLine, FaStore, FaUsers } from 'react-icons/fa';
import DailySales from '../daily-sales/DailySales';
import { daysBetween } from '../daily-sales/dailyFormat';
import SalesByMonth from '../sales-by-month/SalesByMonth';
import SalesBySeller from '../sales-by-seller/SalesBySeller';

const DAILY_UP_TO = 92; // Daily Sales' limit; longer periods use Monthly Sales

/*
  One branch, opened from Sales by Branch: its sales trend (Daily Sales for up to 92 days, Monthly
  Sales beyond) or its sellers (Sales by Seller), the same tabs filtered to this branch. Changing
  the period here (e.g. "Show the last 92 days") only changes this view.
*/
const BranchDetail = ({ branch, filters, onLoaded, onBack }) => {
  const [local, setLocal] = useState(() => ({
    ...filters,
    branchIds: [branch._id],
  }));
  const [view, setView] = useState('trend');
  const daily =
    daysBetween(local.from, local.to) <= DAILY_UP_TO &&
    (!local.compare ||
      daysBetween(local.compare.from, local.compare.to) <= DAILY_UP_TO);

  const views = [
    {
      key: 'trend',
      label: daily ? 'Daily trend' : 'Monthly trend',
      Icon: FaChartLine,
    },
    { key: 'sellers', label: 'Sellers', Icon: FaUsers },
  ];

  return (
    <div className="flex flex-col">
      <div className="mx-3 sm:mx-5 mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1 text-sm text-brand-blue hover:underline shrink-0"
          >
            <FaArrowLeft className="text-xs" /> All branches
          </button>
          <h3 className="font-semibold flex items-center gap-1.5 truncate">
            <FaStore className="text-text-gray" /> {branch.name}
          </h3>
        </div>
        <div
          className="flex rounded-lg border border-gray-border p-0.5"
          role="group"
          aria-label="Branch view"
        >
          {views.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => setView(v.key)}
              aria-pressed={view === v.key}
              className={`px-3 py-1.5 rounded-md text-sm flex items-center gap-1 ${view === v.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
            >
              <v.Icon className="text-xs" /> {v.label}
            </button>
          ))}
        </div>
      </div>

      {view === 'sellers' ? (
        <SalesBySeller filters={local} onLoaded={onLoaded} />
      ) : daily ? (
        <DailySales filters={local} setFilters={setLocal} onLoaded={onLoaded} />
      ) : (
        <SalesByMonth
          filters={local}
          setFilters={setLocal}
          onLoaded={onLoaded}
        />
      )}
    </div>
  );
};

export default BranchDetail;
