'use client';
// @search-hide
import React, { Suspense } from 'react';
import Spinner from '@/components/account/common/Spinner';
import StockTakePage from '@/components/account/common/stock-take/StockTakePage';

// counting a stock take (?id=); reads the address, so it needs a Suspense boundary
const Page = () => (
  <Suspense fallback={<Spinner />}>
    <StockTakePage />
  </Suspense>
);

export default Page;
