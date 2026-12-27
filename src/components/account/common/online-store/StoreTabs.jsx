'use client';
import React, { useState } from 'react';

/*
  The tabs of the online store pages (the overview, a branch's page): each tab has a label and a
  short note under it (counts, the account in use), so what's in the other tabs shows without
  opening them. The tab last open is remembered on this device (storageKey).
    const [tab, pickTab] = useStoredTab('onlineStore.tab', 'branches');
    <StoreTabs tabs={[{ id, label, note }]} current={tab} onPick={pickTab}>...panel...</StoreTabs>
  A remembered tab that isn't offered (e.g. Payouts for a manager) falls back to the first.
*/
export const useStoredTab = (storageKey, fallback) => {
  const [tab, setTab] = useState(() => {
    try {
      return localStorage.getItem(storageKey) || fallback;
    } catch {
      return fallback;
    }
  });
  const pick = (id) => {
    setTab(id);
    try {
      localStorage.setItem(storageKey, id);
    } catch {
      // private mode: not remembered
    }
  };
  return [tab, pick];
};

export const currentTab = (tabs, tab) =>
  tabs.some((t) => t.id === tab) ? tab : tabs[0]?.id;

const StoreTabs = ({ name, tabs, current, onPick, children }) => {
  const shown = currentTab(tabs, current);
  return (
    <div className="rounded-xl border border-gray-border bg-white">
      <div
        role="tablist"
        aria-label={name}
        className="flex overflow-x-auto border-b border-gray-border"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`${name}-tab-${t.id}`}
            aria-selected={shown === t.id}
            aria-controls={`${name}-panel-${t.id}`}
            onClick={() => onPick(t.id)}
            className={`flex shrink-0 flex-col items-start border-b-2 px-4 py-2 text-left ${
              shown === t.id
                ? 'border-brand-green text-black'
                : 'border-transparent text-text-gray hover:text-black'
            }`}
          >
            <span className="text-sm font-semibold">{t.label}</span>
            {t.note && <span className="text-xs text-text-gray">{t.note}</span>}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${name}-panel-${shown}`}
        aria-labelledby={`${name}-tab-${shown}`}
      >
        {children}
      </div>
    </div>
  );
};

export default StoreTabs;
