'use client';
// @search shifts, shift, open shift, end sales, close shift, staff on shift
import React from 'react';
import MyShifts from '@/components/account/common/my-shifts/MyShifts';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return <MyShifts />;
};

export default Page;
