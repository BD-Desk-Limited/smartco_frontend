'use client';
// @search staff, positions, production, seller, station, roles
import React from 'react';
import MyStaffs from '@/components/account/manager/my-staffs/MyStaffs';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return <MyStaffs />;
};

export default Page;
