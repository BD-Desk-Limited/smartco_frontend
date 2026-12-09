'use client';
// Extra words the header search ("Search app") should find this page by.
// See scripts/generateSearchIndex.mjs.
// @search segments, categories, customer tiers
import CustomerGroupsPage from '@/components/account/admin/my-customers/CustomerGroupsPage';
import React from 'react';
import FeatureGate from '@/components/account/common/FeatureGate';

const page = () => {
  return (
    <div className="h-full">
      <FeatureGate feature="customer_engagement">
        <CustomerGroupsPage />
      </FeatureGate>
    </div>
  );
};

export default page;
