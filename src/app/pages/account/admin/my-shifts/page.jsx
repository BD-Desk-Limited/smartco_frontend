'use client';
// @search-title My shifts
// @search shifts, shift, open shift, end sales, close shift, staff on shift
import React from 'react';
import Header from '@/components/account/admin/shell/AdminHeader';
import MyShifts from '@/components/account/common/my-shifts/MyShifts';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// admins with Shift_Management run shifts at every branch
const Page = () => {
  const accessCheckFailed = PageAccessRequirement('admin', 'Shift_Management');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="h-full overflow-y-auto w-full bg-background-1">
      <div className="w-full sticky top-0 z-[60]">
        <Header />
      </div>
      <MyShifts />
    </div>
  );
};

export default Page;
