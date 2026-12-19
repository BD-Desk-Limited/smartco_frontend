'use client';
// @search indirect costs, expenses, running costs, rent, salaries, utilities, bills, overheads
import React from 'react';
import Expenses from '@/components/account/common/expenses/Expenses';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// managers an admin gave the Expenses permission: their own branches only
const Page = () => {
  const accessCheckFailed = PageAccessRequirement(
    'manager',
    'Expenses_Management'
  );
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <Expenses
      purchasesLink="/pages/account/manager/purchases"
      reportLink="/pages/account/manager/reports/profit?tab=net-profit"
    />
  );
};

export default Page;
