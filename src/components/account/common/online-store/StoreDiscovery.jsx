'use client';
import React, { useState } from 'react';
import { FaChevronRight, FaMapMarkerAlt } from 'react-icons/fa';
import { setStoreDiscoveryService } from '@/services/onlineStoreServices';
import { Switch } from './storeStatus';

/*
  The overview's Home page tab: whether the business is suggested to new customers nearby on the
  customer app's home page (admins; off until they choose), and which branches are on the map
  (only branches with a map pin, live, can be suggested). Customers who have the store's link, or
  opened it before, always see it.
*/
const StoreDiscovery = ({ data, confirm, onSaved, onOpen }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const { showNearby, pinned, canEdit } = data.discovery;
  const unpinned = data.branches.filter((b) => !b.location);

  const set = async (on) => {
    if (on) {
      const yes = await confirm({
        title: 'Suggest your store to new customers?',
        message:
          'Customers near your branches will see your store on the SmartCo customer app’s home page, among other businesses, when it matches what they like. Only live branches with a map pin are shown.',
        confirmText: 'Show my store',
      });
      if (!yes) return;
    }
    setBusy(true);
    setError(null);
    const response = await setStoreDiscoveryService(on);
    setBusy(false);
    if (response.error) setError(response.error);
    else onSaved(response.data, response.message);
  };

  return (
    <div className="flex flex-col gap-4 p-3">
      <label className="flex max-w-xl items-start justify-between gap-4 rounded-xl border border-gray-border p-3">
        <span className="flex flex-col gap-1">
          <span className="text-sm font-medium">
            Show my store to new customers nearby
          </span>
          <span className="text-xs text-text-gray">
            {showNearby
              ? 'On: customers near your branches can find you on the customer app’s home page.'
              : 'Off: only customers with your link, or who opened your store before, see it.'}
            {!canEdit && ' An admin changes this.'}
          </span>
        </span>
        <Switch
          on={showNearby}
          disabled={busy || !canEdit}
          onChange={set}
          label="Show my store to new customers nearby"
        />
      </label>
      {error && <p className="text-sm text-red-700">{error}</p>}

      <div className="flex flex-col gap-2">
        <p className="text-sm">
          <FaMapMarkerAlt className="mr-1 inline text-brand-blue" />
          {pinned} of {data.branches.length} branch
          {data.branches.length === 1 ? '' : 'es'} on the map.
        </p>
        <p className="text-xs text-text-gray">
          A branch needs a map pin to be suggested nearby, found as the closest
          branch and given directions to. Set it on the branch’s Location tab.
        </p>
        {unpinned.length > 0 && (
          <ul className="flex max-w-xl flex-col divide-y divide-gray-border rounded-lg border border-gray-border">
            {unpinned.map((b) => (
              <li key={b._id}>
                <button
                  type="button"
                  onClick={() => onOpen(b._id)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-background-1"
                >
                  <span>{b.name}</span>
                  <span className="flex items-center gap-1 text-xs text-text-gray">
                    No map pin <FaChevronRight />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default StoreDiscovery;
