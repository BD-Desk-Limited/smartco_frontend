'use client';
import React, { useEffect, useState } from 'react';
import {
  FaBlender,
  FaClipboardCheck,
  FaDoorOpen,
  FaTrashAlt,
} from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import { firstName } from '@/utilities/stringUtils';
import { fetchUnreadCountMessagesService } from '@/services/stockTakeServices';
import Conversions from '@/components/account/manager/conversions/Conversions';
import SalesPointWaste from './waste/SalesPointWaste';
import SalesPointStockCount from './stock-count/SalesPointStockCount';
import Footer from './Footer';
import { useShift } from './shift-management/ShiftContext';
import ExpiryAlerts from './ExpiryAlerts';

/*
  Sales point for production staff (position "production", set by a manager in My staffs): no till.
    Production   record what was made; it waits for a branch manager's approval (the stock moves then)
    Waste        record stock lost; a manager approves it
    Count stock  count at a work station while a stock take is on (unread messages shown)
  The work branch is chosen as at the till (SalesPointPage).
  On top, whatever the tab: what this person made that is going off (ExpiryAlerts).
*/
const TABS = [
  { name: 'production', label: 'Production', Icon: FaBlender },
  { name: 'waste', label: 'Waste', Icon: FaTrashAlt },
  { name: 'stock-count', label: 'Count stock', Icon: FaClipboardCheck },
];

const ProductionStation = ({
  workBranch,
  mode,
  setMode,
  lightThemeStyle,
  darkThemeStyle,
}) => {
  const { user, logOutSalesPoint } = useAuth();
  const shiftState = useShift(); // shifts on: work only on an open shift
  const [tab, setTab] = useState('production');
  const [unread, setUnread] = useState({ branch: null, count: 0 });
  const style = mode === 'light' ? lightThemeStyle : darkThemeStyle;
  const branchId = workBranch?._id ? String(workBranch._id) : null;

  // unread messages on this person's stock counts, refreshed when the tab changes
  useEffect(() => {
    if (!branchId) return undefined;
    let live = true;
    fetchUnreadCountMessagesService(branchId).then((r) => {
      if (live && !r.error) {
        setUnread({ branch: branchId, count: r.data?.unread || 0 });
      }
    });
    return () => {
      live = false;
    };
  }, [branchId, tab]);
  const unreadCount = unread.branch === branchId ? unread.count : 0;

  const shared = { workBranch, mode, lightThemeStyle, darkThemeStyle };

  return (
    <div className={`h-screen flex flex-col ${style}`}>
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-gray-border">
        <div>
          <p className="font-semibold flex items-center gap-2">
            <FaBlender className="text-brand-green" /> Production station
          </p>
          <p className="text-xs opacity-70">
            {workBranch?.name || 'Choose your branch'} ·{' '}
            {firstName(user?.fullName || '')}
          </p>
        </div>
        <button
          type="button"
          onClick={logOutSalesPoint}
          className="h-9 px-3 rounded-md border border-gray-border flex items-center gap-2 text-sm"
        >
          <FaDoorOpen /> Logout
        </button>
      </header>

      <nav
        aria-label="Production station"
        className="flex gap-1 px-2 py-2 overflow-x-auto no-scrollbar border-b border-gray-border"
      >
        {TABS.map((t) => (
          <button
            key={t.name}
            type="button"
            onClick={() => setTab(t.name)}
            aria-current={tab === t.name ? 'page' : undefined}
            className={`relative h-10 px-4 rounded-md text-sm flex items-center gap-2 whitespace-nowrap ${
              tab === t.name
                ? 'bg-brand-green text-white font-semibold'
                : 'hover:bg-gray-shadow8/40'
            }`}
          >
            <t.Icon /> {t.label}
            {t.name === 'stock-count' && unreadCount > 0 && (
              <span
                aria-label={`${unreadCount} unread`}
                className="ml-1 rounded-full bg-error text-white text-[10px] px-1.5"
              >
                {unreadCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto no-scrollbar p-2 md:p-4">
        {branchId && (
          <ExpiryAlerts
            branchId={branchId}
            refreshKey={tab}
            onRecordWaste={() => setTab('waste')}
          />
        )}
        {!workBranch ? null : !shiftState.canWork ? (
          <div className="max-w-md mx-auto mt-10 rounded-xl bg-white text-text-black p-5 text-center shadow">
            <p className="font-semibold">You are not on a shift</p>
            <p className="text-sm text-text-gray">
              Shifts are on at this branch: production, waste and counting start
              once a manager puts you on an open shift.
            </p>
          </div>
        ) : tab === 'production' ? (
          <div className="max-w-5xl mx-auto flex flex-col gap-2">
            <div>
              <h1 className="text-lg font-semibold">Record production</h1>
              <p className="text-sm opacity-70">
                What you made from ingredients. A manager approves it; the
                ingredients come off the stock and what you made is added then.
              </p>
            </div>
            <Conversions
              station={{
                branch: { _id: branchId, name: workBranch.name },
              }}
            />
          </div>
        ) : tab === 'waste' ? (
          <SalesPointWaste {...shared} />
        ) : (
          <SalesPointStockCount {...shared} />
        )}
      </main>

      <Footer mode={mode} setMode={setMode} style={style} />
    </div>
  );
};

export default ProductionStation;
