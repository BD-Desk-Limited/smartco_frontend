'use client';
import React, { useCallback, useState } from 'react';
import SalesPointNotification from '../notifications/SalesPointNotification';
import MovableCircle from './MovableCircle';
import ShiftManagementSidebar from './ShiftManagementSidebar';
import { useShift } from './ShiftContext';
import { clockLeft, useNow } from './useNow';

/*
  Sales point, at a branch with shifts on: the floating "My Shift" button (its panel: the shift, who
  started it, the person's position), the countdown banner while sales are ending, and the popup
  when a manager ends sales ("Kola has ended sales on this shift"), once per ending.
  Stock issues: the button's badge counts what needs this person (stock to confirm, requests to
  issue for store-keepers, unread messages, e.g. a tag); anything new shows in the sales point's
  usual pop-up notification (top right).
*/
const seenKey = (shift) =>
  `shiftEndSeen_${shift?._id}_${shift?.sales?.endsAt || ''}`;
const wasSeen = (shift) => {
  try {
    return sessionStorage.getItem(seenKey(shift)) === '1';
  } catch {
    return false;
  }
};

const ShiftManagement = ({ style }) => {
  const shiftState = useShift();
  const { enabled, shift } = shiftState;
  const now = useNow(1000);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(null); // the ending last dismissed here
  // stock issues needing this person, as last seen (the pop-up when more come in)
  const counts = shift?.issues || {};
  // and the shift's own asks: take over the opening stock, count the station
  const handoverDue = ['waiting', 'disputed'].includes(shift?.handover) ? 1 : 0;
  const countDue = shift?.count === 'counting' ? 1 : 0;
  const needs =
    (counts.toConfirm || 0) + (counts.toIssue || 0) + handoverDue + countDue;
  const unread = counts.unread || 0;
  const [seen, setSeen] = useState({ needs: 0, unread: 0 });
  if (needs < seen.needs || unread < seen.unread) {
    setSeen({
      needs: Math.min(needs, seen.needs),
      unread: Math.min(unread, seen.unread),
    });
  }
  const markSeen = useCallback(
    () => setSeen({ needs, unread }),
    [needs, unread]
  );
  if (!enabled) return null;
  const badge = needs + unread;
  const showIssueNote = !open && (needs > seen.needs || unread > seen.unread);
  const noteTitle =
    needs > seen.needs
      ? countDue
        ? 'The shift count has started'
        : handoverDue
          ? 'Confirm the stock you take over'
          : counts.toConfirm
            ? 'Stock waiting for your signature'
            : 'Stock requested on your shift'
      : 'New message on a stock issue';
  const noteText = [
    countDue ? 'Count what is left at your work station' : '',
    handoverDue ? 'Check the opening stock at your station' : '',
    counts.toConfirm ? `${counts.toConfirm} to confirm or dispute` : '',
    counts.toIssue ? `${counts.toIssue} request(s) to issue` : '',
    unread ? `${unread} unread message(s)` : '',
  ]
    .filter(Boolean)
    .concat('Open My Shift to see them.')
    .join(' · ');

  const state = shiftState.salesStateAt(now);
  const ended = shift && state !== 'open';
  const showPopup = ended && dismissed !== seenKey(shift) && !wasSeen(shift);
  const dismiss = () => {
    try {
      sessionStorage.setItem(seenKey(shift), '1');
    } catch {
      // shown again on reload: harmless
    }
    setDismissed(seenKey(shift));
  };

  return (
    <>
      {shift && state === 'ending' && (
        <div
          role="status"
          className="fixed top-2 left-1/2 -translate-x-1/2 z-[70] rounded-full bg-amber-500 text-white px-4 py-2 text-sm font-semibold shadow-lg"
        >
          Sales end in {clockLeft(new Date(shift.sales.endsAt).getTime() - now)}{' '}
          · finish your orders
        </div>
      )}

      {open ? (
        <div className="fixed inset-y-0 right-0 z-[80] w-full max-w-md">
          <ShiftManagementSidebar
            style={style}
            setMinimized={() => {
              markSeen();
              setOpen(false);
            }}
          />
        </div>
      ) : (
        <MovableCircle
          setMinimized={() => {
            markSeen();
            setOpen(true);
          }}
          muted={!shift || state === 'closed'}
          badge={badge}
        />
      )}

      {showIssueNote && !showPopup && (
        <SalesPointNotification
          type="info"
          title={noteTitle}
          message={noteText}
          autoCloseDuration={8000}
          onClose={markSeen}
          position="top-right"
        />
      )}

      {showPopup && (
        <div className="fixed inset-0 z-[90] bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl overflow-hidden bg-[#f0f0f0] shadow-xl">
            <div className="h-16 bg-brand-green" />
            <div className="p-5 flex flex-col items-center gap-4">
              <div className="w-full rounded-xl bg-white p-5 text-center flex flex-col gap-3">
                <p className="text-lg font-semibold text-red-600">
                  {shift.sales.changedBy || 'Your manager'} has ended sales on
                  this shift
                </p>
                <p className="text-sm text-text-black">
                  Please complete all pending transactions
                </p>
                <p className="text-sm text-text-black">
                  Please complete all customer registrations
                </p>
                {state === 'ending' && (
                  <p className="text-xs text-text-gray">
                    New sales stop in{' '}
                    {clockLeft(new Date(shift.sales.endsAt).getTime() - now)}.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={dismiss}
                className="w-36 h-14 rounded-xl bg-brand-green text-white font-semibold"
              >
                Ok
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ShiftManagement;
