'use client';
// @search-title Profit Reports
// @search profit, packaging, bags, boxes, saved, over-used
import React from 'react';
import ProfitReportsPage from '@/components/account/admin/reports/ProfitReportsPage';

// the profit reports for a branch manager (their branches only)
const Page = () => <ProfitReportsPage side="manager" />;

export default Page;
