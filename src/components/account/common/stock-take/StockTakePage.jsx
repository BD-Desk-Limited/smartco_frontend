'use client';
import React from 'react';
import { useSearchParams } from 'next/navigation';
import { useAreaAccess } from '@/utilities/accountArea';
import ErrorInterface from '@/components/account/common/errorInterface';
import StockTakeCount from './StockTakeCount';

// /stock-take?id=<id>: counting a stock take (admins with Materials Management; branch managers
// for their branches). &sheet=<id> opens that staff count (e.g. from a notification).
const isId = (v) => /^[0-9a-fA-F]{24}$/.test(v || '');
const StockTakePage = () => {
  const params = useSearchParams();
  const id = params.get('id');
  const sheet = params.get('sheet');
  const accessCheckFailed = useAreaAccess('Materials_Management');
  if (accessCheckFailed) return accessCheckFailed;
  if (!isId(id)) {
    return (
      <ErrorInterface error="Open a stock take from Reports > Inventory > Stock Reconciliation." />
    );
  }
  return (
    <StockTakeCount
      key={id}
      id={id}
      initialSheet={isId(sheet) ? sheet : null}
    />
  );
};

export default StockTakePage;
