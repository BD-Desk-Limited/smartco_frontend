// @search banking, cash declaration, proof of payment, cash reconciliation, finance approval

import FinanceCashReconciliation from '@/components/account/admin/cashReconcilliation/CashReconcilliationPage';
import React from 'react';
import FeatureGate from '@/components/account/common/FeatureGate';

const page = () => {
  return (
    <FeatureGate feature="cash_reconciliation">
      <FinanceCashReconciliation />
    </FeatureGate>
  );
};

export default page;
