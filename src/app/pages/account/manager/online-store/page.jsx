'use client';
// @search online store, customer app, store link, shop link, order online, online orders, list products online
import React, { Suspense } from 'react';
import OnlineStore from '@/components/account/common/online-store/OnlineStore';
import FeatureGate from '@/components/account/common/FeatureGate';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// managers: their own branches (?branch=<id>: one branch's store)
const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading…</div>}>
      <FeatureGate feature="online_store">
        <OnlineStore side="manager" />
      </FeatureGate>
    </Suspense>
  );
};

export default Page;
