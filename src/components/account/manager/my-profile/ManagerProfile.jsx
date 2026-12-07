'use client';
import React, { useState } from 'react';
import { FaUserCircle } from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import SalesPointPinSetting from '@/components/account/common/SalesPointPinSetting';
import ResetPassword from '@/components/account/admin/my-profile/components/password/ResetPassword';
import MultiFactorAuthentication from '@/components/account/admin/my-profile/components/mfa/MultiFactorAuthentication';
import MySessions from '@/components/account/admin/my-profile/components/sessions/MySessions';

/*
  Manager > My profile: their own settings. Sales point PIN first (they need it to use the sales
  point: signing in there, and going to it from here), then password, sign-in codes (MFA) and the
  devices they are signed in on.
*/
const TABS = [
  { key: 'pin', label: 'Sales point PIN', Component: SalesPointPinSetting },
  { key: 'password', label: 'Password', Component: ResetPassword },
  { key: 'mfa', label: 'Sign-in codes', Component: MultiFactorAuthentication },
  { key: 'sessions', label: 'My sessions', Component: MySessions },
];

const ManagerProfile = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState('pin');
  const Active = TABS.find((t) => t.key === tab).Component;
  return (
    <div className="flex flex-col gap-4 p-3 md:p-6 max-w-4xl w-full mx-auto text-text-black">
      <div className="flex items-center gap-3">
        <FaUserCircle className="text-3xl text-brand-blue" />
        <div>
          <h1 className="text-xl font-semibold">
            {user?.fullName || 'My profile'}
          </h1>
          <p className="text-sm text-text-gray">
            Staff ID {user?.staffId || '—'} · {user?.email || ''}
          </p>
        </div>
      </div>
      <nav
        aria-label="My profile"
        className="flex flex-wrap gap-1 border-b border-gray-border"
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
            {t.key === 'pin' && user && !user.hasSalesPointPin && (
              <span className="ml-1 rounded-full bg-amber-100 text-amber-800 px-1.5 text-[10px] font-semibold">
                not set
              </span>
            )}
          </button>
        ))}
      </nav>
      <Active />
    </div>
  );
};

export default ManagerProfile;
