'use client';
import React, { useState } from 'react';
import ErrorModal from '@/components/auth/commons/ErrorModal';
import { useShift } from './ShiftContext';

/*
  Which station sales staff work at: the till (seller) or the production station (production).
    On a shift (shifts on): the position on the shift wins (the server also writes it to My staffs).
    Otherwise: the position from My staffs.
  When it changes (a shift opens with another position, or a manager changes it on the shift) a
  message says so, and Ok takes the person to the new station: no signing out and in.
  Managers and admins at the sales point always get the till.
    staff               role seller, not a manager or admin here from their console
    positionsOn         the plan has staff positions
    renderStation(s)    'seller' | 'production' -> the screen
*/
const ShiftStation = ({ staff, positionsOn, userPosition, renderStation }) => {
  const { loaded, enabled, shift } = useShift();
  const fromShift = enabled && shift ? shift.position : null;
  const station =
    staff && positionsOn && (fromShift || userPosition) === 'production'
      ? 'production'
      : 'seller';
  // the station on screen (set once the shift is known; moved on with Ok)
  const [started, setStarted] = useState(null);
  if (loaded && started === null) setStarted(station);
  const moved = started !== null && station !== started;

  return (
    <>
      {renderStation(started || station)}
      {moved && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-[70]">
          <ErrorModal
            title="Your position has changed"
            message={`On ${shift?.name || 'this shift'} you are on ${
              station === 'production' ? 'production' : 'sales (the till)'
            }. Press Ok to go there.`}
            buttonStyle="bg-brand-blue text-white"
            onClose={() => setStarted(station)}
          />
        </div>
      )}
    </>
  );
};

export default ShiftStation;
