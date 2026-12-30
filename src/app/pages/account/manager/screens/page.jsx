'use client';
// @search screens, kitchen screen, kiosk, self service, waiting screen, display, tv, screen code
import React from 'react';
import Screens from '@/components/account/common/screens/Screens';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// managers: the screens at their own branches (Premium: 'self_service')
const Page = () => {
  const accessCheckFailed = PageAccessRequirement('manager', '');
  if (accessCheckFailed) return accessCheckFailed;
  return <Screens side="manager" />;
};

export default Page;
