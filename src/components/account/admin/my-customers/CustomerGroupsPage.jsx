'use client';
import React from 'react';
import { useAreaAccess } from '@/utilities/accountArea';
import CustomerGroups from './components/CustomerGroups';

const CustomerGroupsPage = () => {
  const pageDescription =
    'Customer groups are a way to categorize and manage your customers based on specific criteria. This page allows you to create, edit, and manage customer groups, set group criteria, and view group details. You can also assign customers to different groups and perform other administrative tasks related to customer group management.';

  // Check if the user has access to this page
  const accessCheckFailed = useAreaAccess('Customer_Management'); // admins: this access; managers: the manager role

  if (accessCheckFailed) {
    return accessCheckFailed;
  }

  return (
    <div className="flex flex-row gap-0 bg-background-1 h-full">
      <div className="w-full h-full overflow-y-auto ">
        <CustomerGroups pageDescription={pageDescription} />
      </div>
    </div>
  );
};

export default CustomerGroupsPage;
