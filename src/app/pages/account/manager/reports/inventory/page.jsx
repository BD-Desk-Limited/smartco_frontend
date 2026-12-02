'use client';
// @search-title Inventory Reports
// @search stock, stock levels, low stock, conversions, waste, expiry
import React, { Suspense } from 'react';
import InventoryReports from '@/components/account/admin/reports/components/inventory-reports/InventoryReports';
import Spinner from '@/components/account/common/Spinner';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// the inventory reports for a branch manager (their branches only; stock levels can be seen, not
// changed). Reads ?branch= / ?tab= (useSearchParams), so it needs a Suspense boundary.
const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <Suspense fallback={<Spinner />}>
      <InventoryReports side="manager" pageDescription="" />
    </Suspense>
  );
};

export default Page;
