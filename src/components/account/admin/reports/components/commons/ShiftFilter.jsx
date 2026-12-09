import React, { useEffect, useState } from 'react';
import { FaUserClock } from 'react-icons/fa';
import { fetchShiftOptionsService } from '@/services/reportServices';
import BranchMultiSelect from './BranchMultiSelect';

/*
  The sales reports' Shift filter (Pro: 'shifts'): only the sales made on the chosen shifts. Lists
  the shifts open at some time in the period at the chosen branches. The choice is kept in
  filters.exclude.shifts (see withShifts), so every tab that takes `exclude` reloads with it.
    filters: the reports' shared filters; setFilters
*/
export const withShifts = (exclude, shifts) => {
  const { shifts: _old, ...rest } = exclude || {};
  const next = { ...rest, ...(shifts?.length ? { shifts } : {}) };
  return next.aboveAmount || next.scheduledOrders || next.shifts ? next : null;
};

const shortDay = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const ShiftFilter = ({ filters, setFilters }) => {
  const { from, to, branchIds } = filters;
  const key = JSON.stringify({ from, to, branchIds });
  const [options, setOptions] = useState({ key: null, list: [] });

  useEffect(() => {
    let live = true;
    fetchShiftOptionsService(JSON.parse(key)).then((r) => {
      if (live) setOptions({ key, list: r.data || [] });
    });
    return () => {
      live = false;
    };
  }, [key]);

  const list = options.list.map((s) => ({
    _id: s._id,
    name: `${s.name} ${s.number} · ${shortDay(s.openedAt)}${s.status === 'open' ? ' (open)' : ''}${(branchIds || []).length === 1 ? '' : ` · ${s.branch.name}`}`,
  }));
  return (
    <BranchMultiSelect
      branches={list}
      value={filters.exclude?.shifts || []}
      onChange={(shifts) =>
        setFilters((prev) => ({
          ...prev,
          exclude: withShifts(prev.exclude, shifts),
        }))
      }
      allLabel="All shifts"
      noun="shift"
      plural="shifts"
      Icon={FaUserClock}
    />
  );
};

export default ShiftFilter;
