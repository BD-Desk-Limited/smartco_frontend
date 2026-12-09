'use client';
// @search-title Reports
// @search sales report, total sales, daily, hourly, products, sellers, payment types, scheduled orders
import React from 'react';
import SalesReports from '@/components/account/admin/reports/components/sales-reports/SalesReports';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// the sales reports for a branch manager: the admin's report screens, covering only their branches
const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return <SalesReports side="manager" pageDescription="" />;
};

export default Page;
