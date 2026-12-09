'use client';
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { fetchMyShiftService } from '@/services/shiftServices';

/*
  The till's shift (Backend utilities/shifts.js myShift), for everything at the sales point.
  Asked every 20 seconds while the tab is visible (a small request), and when the tab comes back;
  the last answer is kept on the device, so the till still knows its shift offline (and tells the
  latest as soon as it is back online).
    enabled   shifts are on at this branch (and the plan has them)
    shift     the open shift this person is on, or null
    canWork   not blocked: shifts off, or on a shift (production, waste, counting)
    salesState / endsAt: open | ending (countdown until endsAt) | closed
    refresh()    ask the server now (e.g. after a stock issue changed)
    canAdd(now)  new items may go in a sale: shifts off, or sales open / still in the countdown.
                 The order in hand and pending orders can always be finished.
*/
const POLL_MS = 20000;
const OFF = { enabled: false, shift: null, loaded: true };
const ShiftContext = createContext(null);
const cacheKey = (branch, user) => `shiftState_${branch}_${user}`;

const salesStateAt = (shift, now) => {
  const s = shift?.sales || {};
  if (s.state === 'ending' && s.endsAt && new Date(s.endsAt).getTime() <= now) {
    return 'closed';
  }
  return s.state || 'open';
};

export const ShiftProvider = ({ branchId, userId, children }) => {
  const [state, setState] = useState({
    key: null,
    enabled: false,
    shift: null,
  });
  const key = branchId && userId ? cacheKey(branchId, userId) : null;
  const checkRef = useRef(null); // ask the server now (after a stock issue changes)

  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    const fromCache = () => {
      try {
        const cached = JSON.parse(localStorage.getItem(key) || 'null');
        if (cached && live) setState({ ...cached, key, offline: true });
      } catch {
        // nothing kept on this device
      }
    };
    const check = async (force) => {
      if (document.visibilityState === 'hidden' && force !== true) return;
      const r = await fetchMyShiftService(branchId);
      if (!live) return;
      if (r.data) {
        const next = { enabled: r.data.enabled, shift: r.data.shift };
        setState({ ...next, key, offline: false });
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // storage full or blocked: the till still works online
        }
      } else {
        // offline, or the check failed (server error, session ending): keep the last known
        // shift rather than treating shifts as off (that would hide the My Shift button)
        if (!r.offline) console.warn('Shift check failed:', r.status, r.error);
        fromCache();
      }
    };
    fromCache();
    check();
    checkRef.current = () => check(true);
    const every = setInterval(check, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', check);
    return () => {
      live = false;
      checkRef.current = null;
      clearInterval(every);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', check);
    };
  }, [key, branchId]);

  const current = state.key === key ? state : { enabled: false, shift: null };
  const value = {
    loaded: state.key === key,
    offline: Boolean(current.offline),
    enabled: Boolean(current.enabled),
    shift: current.shift || null,
    canWork: !current.enabled || Boolean(current.shift),
    refresh: () => checkRef.current?.(),
    salesStateAt: (now) => salesStateAt(current.shift, now),
    canAdd: (now) =>
      !current.enabled ||
      (Boolean(current.shift) && salesStateAt(current.shift, now) !== 'closed'),
  };
  return (
    <ShiftContext.Provider value={value}>{children}</ShiftContext.Provider>
  );
};

// the till's shift; outside a ShiftProvider: shifts off (nothing blocked)
export const useShift = () =>
  useContext(ShiftContext) || {
    ...OFF,
    offline: false,
    canWork: true,
    salesStateAt: () => 'open',
    canAdd: () => true,
    refresh: () => {},
  };
