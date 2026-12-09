'use client';
// @search sms, email, campaign, broadcast, send message
import MessageCustomerPage from '@/components/account/admin/my-customers/MessageCustomerPage';
import React from 'react';
import FeatureGate from '@/components/account/common/FeatureGate';

const page = () => {
  return (
    <div className="h-full">
      <FeatureGate feature="customer_engagement">
        <MessageCustomerPage />
      </FeatureGate>
    </div>
  );
};

export default page;
