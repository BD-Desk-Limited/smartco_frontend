'use client';
// @search staff, positions, production, seller, station, roles
import React from 'react';
import MyStaffs from '@/components/account/manager/my-staffs/MyStaffs';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';
import FeatureGate from '@/components/account/common/FeatureGate';

const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <FeatureGate feature="staff_positions">
      <MyStaffs />
    </FeatureGate>
  );
};

export default Page;
