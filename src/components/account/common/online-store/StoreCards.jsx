'use client';
import React, { useState } from 'react';
import { FaIdCard } from 'react-icons/fa';
import { setStoreCardsService } from '@/services/onlineStoreServices';
import { Switch } from './storeStatus';

/*
  The overview's Cards tab: membership cards in the SmartCo customer app (admins; on unless turned
  off). Every customer of the business who has a SmartCo account gets its card, with their
  rewards. The till scans the card in "Link a customer". The customer's phone and email are never
  shown.
*/
const StoreCards = ({ data, confirm, onSaved }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const { on, canEdit } = data.cards || { on: true, canEdit: false };

  const set = async (next) => {
    if (!next) {
      const yes = await confirm({
        title: 'Turn membership cards off?',
        message:
          "Customers won't see your card in the SmartCo app any more, and the till won't take it. Their rewards stay; the till finds them by customer number as before.",
        confirmText: 'Turn cards off',
        danger: true,
      });
      if (!yes) return;
    }
    setBusy(true);
    setError(null);
    const response = await setStoreCardsService(next);
    setBusy(false);
    if (response.error) setError(response.error);
    else onSaved(response.data, response.message);
  };

  return (
    <div className="flex flex-col gap-4 p-3">
      <label className="flex max-w-xl items-start justify-between gap-4 rounded-xl border border-gray-border p-3">
        <span className="flex flex-col gap-1">
          <span className="flex items-center gap-2 text-sm font-medium">
            <FaIdCard className="text-brand-blue" /> Membership cards
          </span>
          <span className="text-xs text-text-gray">
            {on
              ? 'On: your customers with a SmartCo account have your card in their app, with the rewards they can use.'
              : 'Off: customers don’t see your card, and the till doesn’t take it.'}
            {!canEdit && ' An admin changes this.'}
          </span>
        </span>
        <Switch
          on={on}
          disabled={busy || !canEdit}
          onChange={set}
          label="Membership cards"
        />
      </label>
      {error && <p className="text-sm text-red-700">{error}</p>}
      <ul className="max-w-xl list-disc pl-5 text-xs text-text-gray">
        <li>
          The card&apos;s code changes every minute, so a screenshot can&apos;t
          be passed around. Scan it in the till&apos;s &quot;Link a
          customer&quot; box.
        </li>
        <li>
          It lists the customer&apos;s rewards and where each can be used (set
          on the reward: at the till, online, or both).
        </li>
        <li>Their phone number and email are never shown to you.</li>
      </ul>
    </div>
  );
};

export default StoreCards;
