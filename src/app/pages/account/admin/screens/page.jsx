'use client';
// @search-title Screens
// @search screens, kitchen screen, kiosk, self service, waiting screen, display, tv, screen code
import React from 'react';
import Header from '@/components/account/admin/shell/AdminHeader';
import Screens from '@/components/account/common/screens/Screens';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// admins with Branch_Management: every branch's screens (Premium: 'self_service'; without it the
// page still lists the screens so they can be signed out, and shows the upgrade hint)
const Page = () => {
  const accessCheckFailed = PageAccessRequirement('admin', 'Branch_Management');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="h-full overflow-y-auto w-full bg-background-1">
      <div className="w-full sticky top-0 z-[60]">
        <Header />
      </div>
      <Screens side="admin" />
    </div>
  );
};

export default Page;
