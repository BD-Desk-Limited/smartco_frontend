'use client';
// @search-title Operations Reports
// @search speed of service, service time, how fast, queue, waiting, target time, pending orders, parked orders, pend, lost orders, voids, voided, removed items, cleared cart, staffing, cashiers per hour, rota, understaffed, busy hours, product projection, production plan, forecast, how much to make, prep list, publish plan
import React from 'react';
import OperationsReportsPage from '@/components/account/admin/reports/OperationsReportsPage';

const page = () => (
  <div className="h-full">
    <OperationsReportsPage />
  </div>
);

export default page;
