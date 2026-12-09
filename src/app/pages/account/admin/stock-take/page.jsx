'use client';
// @search-hide
import React, { Suspense } from 'react';
import Spinner from '@/components/account/common/Spinner';
import StockTakePage from '@/components/account/common/stock-take/StockTakePage';
import FeatureGate from '@/components/account/common/FeatureGate';

// counting a stock take (?id=); reads the address, so it needs a Suspense boundary
const Page = () => (
  <Suspense fallback={<Spinner />}>
    <FeatureGate feature="stock_takes">
      <StockTakePage />
    </FeatureGate>
  </Suspense>
);

export default Page;
