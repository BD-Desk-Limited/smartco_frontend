'use client';
import React, { useState } from 'react';
import OfflineSales from './OfflineSales';
import TillProducts from './TillProducts';

/*
  "Unsynced data": what the till on THIS device keeps so it can sell offline (each device keeps its
  own; open this on the till itself).
    Offline sales            sales not on the server yet, and the items they used (to count stock
                             while offline; the reports have them once they arrive)
    Products on this device  the product list the till sells from: when it was refreshed, its
                             prices against the server's now, refresh it
*/
const TABS = [
  { key: 'sales', label: 'Offline sales', Component: OfflineSales },
  {
    key: 'products',
    label: 'Products on this device',
    Component: TillProducts,
  },
];

const UnsyncedDataCheckPage = () => {
  // each tab reads the browser's own storage in an effect (so only in the browser)
  const [tab, setTab] = useState('sales');
  const Active = TABS.find((t) => t.key === tab).Component;

  return (
    <div className="p-3 md:p-6 flex flex-col gap-4 w-full max-w-6xl mx-auto text-text-black">
      <div>
        <h1 className="text-xl font-semibold">Unsynced data on this device</h1>
        <p className="text-sm text-text-gray">
          What the till on this device keeps so it can sell offline. Each device
          keeps its own, so open this on the till you want to check.
        </p>
      </div>
      <nav
        aria-label="Unsynced data"
        className="flex gap-1 border-b border-gray-border"
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            aria-current={tab === t.key ? 'page' : undefined}
            className={`px-4 py-2 -mb-px text-sm ${
              tab === t.key
                ? 'border-b-2 border-brand-blue text-brand-blue font-semibold'
                : 'text-text-gray hover:text-brand-blue'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <section className="bg-white rounded-xl p-3 md:p-5">
        <Active />
      </section>
    </div>
  );
};

export default UnsyncedDataCheckPage;
