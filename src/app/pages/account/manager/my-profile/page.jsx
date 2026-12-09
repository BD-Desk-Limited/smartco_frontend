'use client';
// @search profile, sales point pin, pin, password, sessions, two factor
import React from 'react';
import ManagerProfile from '@/components/account/manager/my-profile/ManagerProfile';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return <ManagerProfile />;
};

export default Page;
