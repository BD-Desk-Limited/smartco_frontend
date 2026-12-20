'use client';
// @search online store, customer app, store link, shop link, order online, online orders
import React from 'react';
import OnlineStore from '@/components/account/common/online-store/OnlineStore';
import FeatureGate from '@/components/account/common/FeatureGate';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// managers: their own branches
const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <FeatureGate feature="online_store">
      <OnlineStore side="manager" />
    </FeatureGate>
  );
};

export default Page;
