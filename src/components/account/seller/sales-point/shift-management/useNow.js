'use client';
import { useEffect, useState } from 'react';

// the time now, ticking every `everyMs` (for countdowns)
export const useNow = (everyMs = 1000) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
};

// '2:05'
export const clockLeft = (ms) => {
  const s = Math.max(Math.ceil(ms / 1000), 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
