'use client';
// @search stock transfer, move stock, send stock, transfers
import React from 'react';
import InterBranchTransferPage from '@/components/account/admin/inter-branch-transfer/InterBranchTransferPage';
import FeatureGate from '@/components/account/common/FeatureGate';

const page = () => {
  return (
    <div className="h-full">
      <FeatureGate feature="transfers">
        <InterBranchTransferPage />
      </FeatureGate>
    </div>
  );
};

export default page;
