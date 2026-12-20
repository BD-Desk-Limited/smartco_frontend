'use client';
import React from 'react';
import { FaStore } from 'react-icons/fa';

/*
  Online store (Pro: 'online_store'). Admins: every branch (Online_Store_Management); managers:
  their own branches. Where the store links to each branch are copied and what the customer app
  lists is chosen. The page itself is still to be designed.
*/
const OnlineStore = ({ side = 'admin' }) => (
  <div className="w-full p-3 md:p-8 flex flex-col gap-4">
    <div className="flex items-center gap-3">
      <FaStore className="text-brand-green text-2xl" aria-hidden="true" />
      <div>
        <h1 className="text-xl font-semibold">Online store</h1>
        <p className="text-sm text-text-gray">
          {side === 'manager'
            ? 'Your branches’ store in the customer app.'
            : 'Your branches’ stores in the customer app.'}
        </p>
      </div>
    </div>
  </div>
);

export default OnlineStore;
