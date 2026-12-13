'use client';
// @search-title VAT report
// @search vat, tax audit, vat returns, output vat, tax breakdown, tax report
import React from 'react';
import VatReport from '@/components/account/admin/tax-management/components/vat-report/VatReport';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

const pageDescription =
  'How the VAT on your sales was worked out: the totals, by rate, by branch, by date and by product, down to every item sold (when, which order, which branch, who sold it). Click any row to see its items. Download the items as a CSV file for your accountant or a tax audit. Sales to check are those where the VAT recorded is not the rate × the VAT base.';

const Page = () => {
  const accessCheckFailed = PageAccessRequirement('admin', 'Tax_Management');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="h-full overflow-y-auto w-full bg-background-1">
      <VatReport pageDescription={pageDescription} />
    </div>
  );
};

export default Page;
