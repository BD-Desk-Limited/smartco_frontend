'use client';
import React, { useId, useState } from 'react';
import { FaChevronDown } from 'react-icons/fa';

/*
  A section of the online store pages that folds away, so a long list (branches, products) doesn't
  push the rest out of reach. Open or closed is remembered on this device (storageKey).
    title     the heading; titleNode replaces it (e.g. a rename form) and then only the arrow folds
    summary   a short line shown beside the title, open or closed (counts, the account in use)
    actions   buttons on the right of the header, always shown
    open / onOpenChange   controlled from outside (expand / collapse all); otherwise its own
    forceOpen kept open whatever was chosen (e.g. while searching)
*/
const KEY = 'onlineStore.section.';
const readOpen = (storageKey, fallback) => {
  if (!storageKey || typeof window === 'undefined') return fallback;
  try {
    const v = localStorage.getItem(KEY + storageKey);
    return v === null ? fallback : v === '1';
  } catch {
    return fallback;
  }
};
export const writeOpen = (storageKey, open) => {
  if (!storageKey) return;
  try {
    localStorage.setItem(KEY + storageKey, open ? '1' : '0');
  } catch {
    // private mode: not remembered
  }
};
export const storedOpen = readOpen;

const StoreSection = ({
  storageKey,
  title,
  titleNode,
  summary,
  actions,
  open: openProp,
  onOpenChange,
  forceOpen = false,
  defaultOpen = true,
  level = 2,
  className = '',
  children,
}) => {
  const [own, setOwn] = useState(() => readOpen(storageKey, defaultOpen));
  const controlled = openProp !== undefined;
  const open = forceOpen || (controlled ? openProp : own);
  const bodyId = useId();
  const Heading = level === 3 ? 'h3' : 'h2';
  const toggle = () => {
    const next = !open;
    writeOpen(storageKey, next);
    if (controlled) onOpenChange?.(next);
    else setOwn(next);
  };
  const arrow = (
    <FaChevronDown
      aria-hidden="true"
      className={`shrink-0 text-text-gray transition-transform ${open ? '' : '-rotate-90'}`}
    />
  );
  return (
    <section
      className={`rounded-xl border border-gray-border bg-white ${className}`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 p-3 ${open ? 'border-b border-gray-border' : ''}`}
      >
        {titleNode ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggle}
              aria-expanded={open}
              aria-controls={bodyId}
              aria-label={open ? 'Fold away' : 'Open'}
              className="rounded p-1 hover:bg-background-1"
            >
              {arrow}
            </button>
            {titleNode}
            {summary && (
              <span className="text-xs text-text-gray">{summary}</span>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-controls={bodyId}
            className="flex min-w-0 items-center gap-2 text-left"
          >
            {arrow}
            <Heading className="font-semibold">{title}</Heading>
            {summary && (
              <span className="text-xs text-text-gray">{summary}</span>
            )}
          </button>
        )}
        {actions && (
          <div className="flex flex-wrap items-center gap-1">{actions}</div>
        )}
      </div>
      {open && <div id={bodyId}>{children}</div>}
    </section>
  );
};

export default StoreSection;
