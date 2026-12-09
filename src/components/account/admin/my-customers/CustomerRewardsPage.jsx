'use client';
import React from 'react';
import { useAreaAccess } from '@/utilities/accountArea';
import CustomerReward from './components/CustomerRewards';

const CustomerRewardsPage = () => {
  const pageDescription =
    'This page allows you to manage customer rewards. You can create customer rewards, set qualifying criteria, set reward limits, qualifying branches, period, and view reward details, edit information, and perform other administrative tasks related to customer rewards.';

  // Check if the user has access to this page
  const accessCheckFailed = useAreaAccess('Customer_Management'); // admins: this access; managers: the manager role

  if (accessCheckFailed) {
    return accessCheckFailed;
  }

  return (
    <div className="flex flex-row gap-0 bg-background-1 h-full">
      <div className="w-full h-full overflow-y-auto ">
        <CustomerReward pageDescription={pageDescription} />
      </div>
    </div>
  );
};

export default CustomerRewardsPage;
