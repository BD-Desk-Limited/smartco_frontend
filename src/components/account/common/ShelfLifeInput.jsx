'use client';
import React, { useState } from 'react';
import { SHELF_LIFE_UNITS, bestShelfLifeUnit } from '@/utilities/shelfLife';

/*
  How long a prepared material keeps after it is made: a number and minutes / hours / days.
  value: minutes (null or '' = not set); onChange(minutes | null).
*/
const ShelfLifeInput = ({ value, onChange, className = '' }) => {
  const minutes = value === '' || value == null ? null : Number(value);
  const [unit, setUnit] = useState(() => bestShelfLifeUnit(minutes).value);
  const factor = SHELF_LIFE_UNITS.find((u) => u.value === unit).minutes;
  // what is typed, kept while it still means the same minutes (so "1." or "0.5" can be typed)
  const [typed, setTyped] = useState({ text: '', minutes: undefined });
  const text =
    typed.minutes === minutes
      ? typed.text
      : minutes === null
        ? ''
        : String(Math.round((minutes / factor) * 1000) / 1000);

  const emit = (nextText, nextUnit) => {
    const f = SHELF_LIFE_UNITS.find((u) => u.value === nextUnit).minutes;
    const amount = Number(nextText);
    const next =
      nextText.trim() === '' || !(amount >= 0)
        ? null
        : Math.round(amount * f * 100) / 100;
    setTyped({ text: nextText, minutes: next });
    onChange(next);
  };

  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <input
        type="number"
        min={0}
        step="any"
        inputMode="decimal"
        value={text}
        onChange={(e) => emit(e.target.value, unit)}
        placeholder="e.g. 4"
        aria-label="Shelf life"
        className="border border-gray-border text-text-gray rounded-md p-2 w-24 focus:outline-none focus:ring-1 focus:ring-text-gray"
      />
      <select
        value={unit}
        onChange={(e) => {
          setUnit(e.target.value);
          emit(text, e.target.value);
        }}
        aria-label="Shelf life unit"
        className="border border-gray-border text-text-gray rounded-md p-2 focus:outline-none"
      >
        {SHELF_LIFE_UNITS.map((u) => (
          <option key={u.value} value={u.value}>
            {u.label}
          </option>
        ))}
      </select>
    </span>
  );
};

export default ShelfLifeInput;
