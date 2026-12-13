'use client';
// @search-title Indirect costs
// @search indirect costs, expenses, running costs, rent, salaries, utilities, bills, overheads, equipment, net profit
import React from 'react';
import Header from '@/components/account/admin/shell/AdminHeader';
import Expenses from '@/components/account/common/expenses/Expenses';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// admins with the Expenses permission: every branch and the whole business
const Page = () => {
  const accessCheckFailed = PageAccessRequirement(
    'admin',
    'Expenses_Management'
  );
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="h-full overflow-y-auto w-full bg-background-1">
      <div className="w-full sticky top-0 z-[60]">
        <Header />
      </div>
      <Expenses
        purchasesLink="/pages/account/admin/purchases"
        reportLink="/pages/account/admin/reports/profit?tab=net-profit"
      />
    </div>
  );
};

export default Page;
