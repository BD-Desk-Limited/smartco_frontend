'use client';
// @search waste, losses, expired, spoiled, damaged, theft, missing
import React from 'react';
import ManagerWaste from '@/components/account/manager/waste/ManagerWaste';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return <ManagerWaste />;
};

export default Page;
