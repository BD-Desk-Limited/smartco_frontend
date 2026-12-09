'use client';
import React, { Suspense } from 'react';
import { FaCoins } from 'react-icons/fa';
import { PageAccessRequirement } from '../../common/PageAccessRequirement';
import Spinner from '../../common/Spinner';
import InventoryReports from './components/inventory-reports/InventoryReports';
import { PROFIT_REPORT_NAVS_MAP } from './components/profit-reports/PROFIT_REPORT_NAVS';

// Reports > Profit Reports (admins with Reports access; managers: ProfitReports in their frame)
const ProfitReportsPage = ({ side = 'admin' }) => {
  const accessCheckFailed = PageAccessRequirement(
    side === 'manager' ? 'manager' : 'admin',
    side === 'manager' ? '' : 'Reports'
  );
  if (accessCheckFailed) return accessCheckFailed;

  const reports = (
    <Suspense fallback={<Spinner />}>
      <InventoryReports
        side={side}
        pageDescription=""
        navs={PROFIT_REPORT_NAVS_MAP}
        submenu="profit-reports"
        Icon={FaCoins}
        groupLabel="Profit reports"
        // profit is on sales without tax, after cash discounts, unless switched
        initialFilters={{ taxBasis: 'net', discounts: 'exclude' }}
      />
    </Suspense>
  );
  return side === 'manager' ? (
    reports
  ) : (
    <div className="flex flex-row gap-0 bg-background-1 h-full">
      <div className="w-full h-full overflow-y-auto">{reports}</div>
    </div>
  );
};

export default ProfitReportsPage;
