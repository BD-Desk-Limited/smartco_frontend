'use client';
// @search-title Staff Reports
// @search staff reports, cashier scorecard, staff performance, cashier performance, best cashier, sales per hour, staff ranking, flags, cash short, cash-up differences, voids by cashier, staff score
import React from 'react';
import StaffReportsPage from '@/components/account/admin/reports/StaffReportsPage';

// the staff reports for a branch manager (their branches only)
const Page = () => <StaffReportsPage side="manager" />;

export default Page;
