'use client';
// @search-title Receipt Notes
// @search receipt footer, receipt note, footnote, return policy, advance order note, scheduled order note
import React from 'react';
import ReceiptNotes from '@/components/account/admin/my-customers/components/ReceiptNotes';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

// admins with Customer access
const Page = () => {
  const accessCheckFailed = PageAccessRequirement(
    'admin',
    'Customer_Management'
  );
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="h-full overflow-y-auto w-full bg-background-1">
      <ReceiptNotes />
    </div>
  );
};

export default Page;
