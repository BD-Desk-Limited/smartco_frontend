'use client';
// @search-title Suppliers
// @search suppliers, vendors, add supplier, onboard supplier, edit supplier, delete supplier
import React from 'react';
import SuppliersPage from '@/components/account/admin/purchases-and-supply/SuppliersPage';

const Page = () => {
  return (
    <div className="h-full overflow-y-auto w-full bg-background-1">
      <SuppliersPage />
    </div>
  );
};

export default Page;
