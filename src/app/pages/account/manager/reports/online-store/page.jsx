'use client';
// @search-title Online Store Reports
// @search online store reports, online sales, online orders, app orders, paystack fees, refunds, collected orders, pick-up times, orders to collect
import React from 'react';
import OnlineStoreReportsPage from '@/components/account/admin/reports/OnlineStoreReportsPage';

// the online store reports for a branch manager (their branches only)
const Page = () => <OnlineStoreReportsPage side="manager" />;

export default Page;
