'use client';
import React, { Suspense } from 'react';
import { PageAccessRequirement } from '../../common/PageAccessRequirement';
import Spinner from '../../common/Spinner';
import InventoryReports from './components/inventory-reports/InventoryReports';

const InventoryReportsPage = () => {
  // Reports access, as the sales reports
  const accessCheckFailed = PageAccessRequirement('admin', 'Reports');
  if (accessCheckFailed) return accessCheckFailed;

  return (
    <div className="flex flex-row gap-0 bg-background-1 h-full">
      <div className="w-full h-full overflow-y-auto">
        {/* reads ?branch= / ?tab= (useSearchParams) */}
        <Suspense fallback={<Spinner />}>
          <InventoryReports pageDescription="" />
        </Suspense>
      </div>
    </div>
  );
};

export default InventoryReportsPage;
