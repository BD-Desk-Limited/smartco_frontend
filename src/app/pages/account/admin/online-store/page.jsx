'use client';
// @search-title Online store
// @search online store, customer app, store link, shop link, order online, online orders
import React from 'react';
import Header from '@/components/account/admin/shell/AdminHeader';
import OnlineStore from '@/components/account/common/online-store/OnlineStore';
import FeatureGate from '@/components/account/common/FeatureGate';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// admins with Online_Store_Management: every branch
const Page = () => {
  const accessCheckFailed = PageAccessRequirement(
    'admin',
    'Online_Store_Management'
  );
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="h-full overflow-y-auto w-full bg-background-1">
      <div className="w-full sticky top-0 z-[60]">
        <Header />
      </div>
      <FeatureGate feature="online_store">
        <OnlineStore side="admin" />
      </FeatureGate>
    </div>
  );
};

export default Page;
