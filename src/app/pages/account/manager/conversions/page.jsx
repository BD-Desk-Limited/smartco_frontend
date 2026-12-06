'use client';
// @search conversion, production, prepare, make, batch, recipe
import React from 'react';
import Conversions from '@/components/account/manager/conversions/Conversions';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';
import FeatureGate from '@/components/account/common/FeatureGate';

const Page = () => {
  // branch managers record what they made (production staff and sign-off come later)
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <FeatureGate feature="production">
      <Conversions />
    </FeatureGate>
  );
};

export default Page;
