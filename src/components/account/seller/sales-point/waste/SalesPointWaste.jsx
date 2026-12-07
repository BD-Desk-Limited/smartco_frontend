'use client';
import React, { useState } from 'react';
import { FaChevronLeft } from 'react-icons/fa';
import WasteEntryForm from '@/components/account/common/waste/WasteEntryForm';
import WasteEntryList from '@/components/account/common/waste/WasteEntryList';

/*
  Sales point > Record waste: staff record stock lost at this branch (expired, spoiled, damaged,
  missing...). It waits for a branch manager's approval before it comes off the stock; their recent
  entries show below with their status.
*/
const SalesPointWaste = ({
  workBranch,
  setActiveMenuItem,
  mode,
  lightThemeStyle,
  darkThemeStyle,
}) => {
  const [version, setVersion] = useState(0);
  const dark = mode !== 'light';
  const branches = workBranch?._id
    ? [{ _id: String(workBranch._id), name: workBranch.name }]
    : [];

  return (
    <div
      className={`w-full max-w-3xl mx-auto p-4 flex flex-col gap-4 ${dark ? darkThemeStyle : lightThemeStyle}`}
    >
      {/* at a production station there is no till to go back to (no setActiveMenuItem) */}
      {setActiveMenuItem && (
        <button
          type="button"
          onClick={() => setActiveMenuItem('sales-items')}
          className="self-start flex items-center gap-2 text-sm underline"
        >
          <FaChevronLeft /> Back to sales
        </button>
      )}
      <div>
        <h1 className="text-lg font-semibold">Record waste</h1>
        <p className="text-sm opacity-70">
          Something expired, spoiled, damaged or missing at{' '}
          {workBranch?.name || 'this branch'}? Record it here. A manager
          approves it before it comes off the stock.
        </p>
      </div>
      {branches.length ? (
        <WasteEntryForm
          branches={branches}
          dark={dark}
          onRecorded={() => setVersion((v) => v + 1)}
        />
      ) : (
        <p className="text-sm text-error">Choose your branch first.</p>
      )}
      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold">Waste you recorded</h2>
        <WasteEntryList version={version} dark={dark} byDay />
      </div>
    </div>
  );
};

export default SalesPointWaste;
