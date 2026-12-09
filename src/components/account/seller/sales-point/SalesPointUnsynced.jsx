'use client';
import React from 'react';
import { FaChevronLeft } from 'react-icons/fa';
import UnsyncedDataCheckPage from '@/components/account/manager/LocalDataManagement/UnsyncedDataCheckPage';

/*
  Sales point > Stock > Unsynced data (managers and admins): what THIS till keeps to sell offline:
  its sales not yet on the server with the items they used (to count stock while offline), and its
  product list against the server's prices (UnsyncedDataCheckPage).
*/
const SalesPointUnsynced = ({ setActiveMenuItem }) => (
  <div className="w-full self-start bg-background-1 text-text-black rounded-md">
    <button
      type="button"
      onClick={() => setActiveMenuItem('sales-items')}
      className="m-3 flex items-center gap-2 text-sm underline"
    >
      <FaChevronLeft /> Back to sales
    </button>
    <UnsyncedDataCheckPage />
  </div>
);

export default SalesPointUnsynced;
