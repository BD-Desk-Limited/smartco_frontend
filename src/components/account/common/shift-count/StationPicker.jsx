'use client';
import React, { useCallback, useState } from 'react';

/*
  "Where are you?": the work station someone counts or takes over stock at, on a shift. Staff are
  asked (nothing chosen at first); once chosen it is remembered for that shift on this device
  (this browser tab), so the opening stock and the count ask once.
    stations: [{ value, label }]; value: the chosen one ('' = not chosen)
    allLabel: offer "all stations" as '' (managers looking over everything)
*/
const keyOf = (shiftId) => `shiftStation_${shiftId}`;
const remembered = (shiftId) => {
  try {
    return sessionStorage.getItem(keyOf(shiftId)) || '';
  } catch {
    return '';
  }
};

export const useChosenStation = (shiftId, remember = true) => {
  const [value, setValue] = useState(() =>
    remember && typeof window !== 'undefined' ? remembered(shiftId) : ''
  );
  const choose = useCallback(
    (next) => {
      setValue(next);
      if (!remember) return;
      try {
        if (next) sessionStorage.setItem(keyOf(shiftId), next);
      } catch {
        // not remembered: asked again next time
      }
    },
    [shiftId, remember]
  );
  return [value, choose];
};

const StationPicker = ({
  stations,
  value,
  onChange,
  label = 'Where are you?',
  placeholder = 'Choose your station',
  allLabel = null,
  dark = false,
}) => {
  const known = stations.some((s) => s.value === value);
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className={`text-xs ${dark ? 'opacity-80' : 'text-text-gray'}`}>
        {label}
      </span>
      <select
        value={known ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        className={`h-10 rounded-md border px-2 text-sm bg-white text-text-black ${!known && !allLabel ? 'border-brand-blue ring-2 ring-blue-100' : 'border-gray-border'}`}
      >
        <option value="" disabled={!allLabel}>
          {allLabel || placeholder}
        </option>
        {stations.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );
};

export default StationPicker;
