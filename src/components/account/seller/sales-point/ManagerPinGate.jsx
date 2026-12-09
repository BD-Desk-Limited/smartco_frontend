'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { FaLock } from 'react-icons/fa';
import { useRouter } from 'next/navigation';
import { verifySalesPointPinService } from '@/services/authServices';
import { backToConsole } from './consoleHome';

/*
  A manager or admin who comes to the sales point from their console (already signed in there) is asked for
  their sales point PIN first, once per browser tab; one who signed in at the sales point (staff ID
  + PIN) is not asked again. No PIN yet: they set one in My profile.
  passed(): the PIN was right.
*/
export const PIN_OK_KEY = (userId) => `salesPointPinOk_${userId}`;

const ManagerPinGate = ({ user, passed, style }) => {
  const router = useRouter();
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null); // { text, noPin }
  const noPin = user && user.hasSalesPointPin === false;

  const check = async (e) => {
    e.preventDefault();
    setBusy(true);
    setProblem(null);
    const r = await verifySalesPointPinService(pin);
    setBusy(false);
    if (r.error) {
      setPin('');
      setProblem({
        text: r.offline
          ? 'You are offline: your PIN cannot be checked. Sign in at the sales point with your staff ID and PIN instead.'
          : r.error,
        noPin: r.code === 'NO_PIN',
      });
      return;
    }
    try {
      sessionStorage.setItem(PIN_OK_KEY(user._id), '1');
    } catch {
      // the check passed: carry on even if it cannot be remembered for this tab
    }
    passed();
  };

  return (
    <div className="absolute inset-0 z-[60] bg-black/80 flex items-center justify-center p-4">
      <form
        onSubmit={check}
        className={`w-full max-w-sm rounded-xl p-5 flex flex-col gap-4 ${style}`}
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="w-12 h-12 rounded-full bg-brand-green/20 text-brand-green flex items-center justify-center">
            <FaLock />
          </span>
          <h2 className="text-lg font-semibold">Your sales point PIN</h2>
          <p className="text-sm opacity-80">
            {noPin || problem?.noPin
              ? 'You have no sales point PIN yet. Set one in My profile to use the sales point.'
              : `${user?.fullName || 'You'}, enter your PIN to use the sales point.`}
          </p>
        </div>
        {!(noPin || problem?.noPin) && (
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            autoComplete="off"
            value={pin}
            onChange={(e) =>
              setPin(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            aria-label="Sales point PIN"
            className="h-12 rounded-md border border-gray-border px-3 text-center text-xl tracking-[0.5em] text-text-black bg-white"
          />
        )}
        {problem && !problem.noPin && (
          <p role="alert" className="text-sm text-red-500 text-center">
            {problem.text}
          </p>
        )}
        {noPin || problem?.noPin ? (
          <Link
            href={
              user?.role === 'admin'
                ? '/pages/account/admin/my-profile?tab=sales-point-pin'
                : '/pages/account/manager/my-profile'
            }
            className="h-10 rounded-md bg-brand-green text-white text-sm font-semibold flex items-center justify-center"
          >
            Set my PIN
          </Link>
        ) : (
          <button
            type="submit"
            disabled={pin.length !== 6 || busy}
            className="h-10 rounded-md bg-brand-green text-white text-sm font-semibold disabled:opacity-50"
          >
            {busy ? 'Checking…' : 'Continue'}
          </button>
        )}
        <button
          type="button"
          onClick={() => backToConsole(user, router)}
          className="text-sm underline opacity-80"
        >
          Back to my console
        </button>
      </form>
    </div>
  );
};

export default ManagerPinGate;
