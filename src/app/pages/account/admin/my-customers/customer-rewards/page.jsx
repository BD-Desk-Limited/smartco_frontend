'use client';
// Extra words the header search ("Search app") should find this page by.
// See scripts/generateSearchIndex.mjs.
// @search reward points, loyalty, points, bonus
import CustomerRewardsPage from '@/components/account/admin/my-customers/CustomerRewardsPage';
import React from 'react';
import FeatureGate from '@/components/account/common/FeatureGate';

const page = () => {
  return (
    <div className="h-full">
      <FeatureGate feature="customer_engagement">
        <CustomerRewardsPage />
      </FeatureGate>
    </div>
  );
};

export default page;
