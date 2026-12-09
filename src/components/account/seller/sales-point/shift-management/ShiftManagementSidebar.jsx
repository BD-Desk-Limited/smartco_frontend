'use client';
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { FaChevronDown, FaChevronUp, FaTimes } from 'react-icons/fa';
import { useShift } from './ShiftContext';
import { clockLeft, useNow } from './useNow';
import ShiftIssues from '@/components/account/common/shift-issues/ShiftIssues';
import ShiftOpening from '@/components/account/common/shift-count/ShiftOpening';
import ShiftCount from '@/components/account/common/shift-count/ShiftCount';

/*
  The "My Shift" panel (mock-up: SHIFT A, Started by, date and time): the shift this person is on,
  their position on it and whether sales are open; the stock it opened with (confirm the handover);
  the shift count, once a manager starts it (count your work station); then its stock issues
  (request stock, confirm or dispute what was issued; store-keepers issue).
  Not on a shift: what to do.
*/
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
const SALES = {
  open: { label: 'Sales open', className: 'bg-green-100 text-green-800' },
  ending: { label: 'Sales ending', className: 'bg-amber-100 text-amber-800' },
  closed: { label: 'Sales closed', className: 'bg-red-100 text-red-800' },
};

// a part of the panel that opens and closes (open at first when it needs this person)
const Section = ({ title, note, startOpen = false, children }) => {
  const [open, setOpen] = useState(startOpen);
  return (
    <section className="mt-4 border-t border-gray-border pt-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-2 text-left"
      >
        <span className="text-sm font-bold uppercase flex flex-wrap items-center gap-2">
          {title}
          {note && (
            <span className="rounded-full bg-red-600 text-white px-2 py-0.5 text-[10px] normal-case">
              {note}
            </span>
          )}
        </span>
        {open ? <FaChevronUp /> : <FaChevronDown />}
      </button>
      {open && <div className="mt-2">{children}</div>}
    </section>
  );
};

const ShiftManagementSidebar = ({ style, setMinimized, dark, focus }) => {
  const { shift, offline, salesStateAt, refresh } = useShift();
  const counts = shift?.issues || {};
  const issueNote = [
    counts.toConfirm ? `${counts.toConfirm} to confirm` : '',
    counts.toIssue ? `${counts.toIssue} to issue` : '',
    counts.unread ? `${counts.unread} unread` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const now = useNow(1000);
  const state = shift ? salesStateAt(now) : null;

  return (
    <motion.div
      initial={{ opacity: 0, x: '80%' }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3 }}
      className={`h-full w-full rounded-l-3xl overflow-y-auto p-6 shadow-2xl ${style}`}
    >
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setMinimized(true)}
          aria-label="Close"
          className="p-2"
        >
          <FaTimes />
        </button>
      </div>
      {shift ? (
        <div className="flex flex-col">
          <h2 className="text-xl font-bold uppercase border-b border-gray-border py-2">
            {shift.name}
          </h2>
          <p className="text-lg border-b border-gray-border py-2">
            Started by: {shift.openedBy}
          </p>
          <p className="text-lg border-b border-gray-border py-2">
            {when(shift.openedAt)}
          </p>
          <div className="flex flex-wrap gap-2 py-3 text-xs font-semibold">
            <span
              className={`rounded-full px-3 py-1 ${SALES[state]?.className}`}
            >
              {SALES[state]?.label}
              {state === 'ending' && shift.sales.endsAt
                ? ` · ${clockLeft(new Date(shift.sales.endsAt).getTime() - now)}`
                : ''}
            </span>
            <span className="rounded-full px-3 py-1 bg-blue-100 text-brand-blue capitalize">
              {shift.position}
            </span>
            {shift.storeKeeper && (
              <span className="rounded-full px-3 py-1 bg-blue-100 text-brand-blue">
                Store-keeper
              </span>
            )}
          </div>
          {state === 'closed' && (
            <p className="text-sm opacity-80">
              {shift.sales.changedBy || 'Your manager'} has ended sales on this
              shift. You can finish the order in hand and pending orders; new
              sales wait until sales are opened again.
            </p>
          )}
          {offline && (
            <p className="text-xs opacity-70 mt-2">
              Offline: this is the shift as last checked. It updates when you
              are back online.
            </p>
          )}
          {offline ? (
            <p className="text-sm opacity-70 mt-4">
              Opening stock, the stock count and stock issues need a connection.
            </p>
          ) : (
            <>
              <Section
                title="Opening stock"
                note={
                  shift.handover === 'waiting'
                    ? 'confirm it'
                    : shift.handover === 'disputed'
                      ? 'disputed'
                      : ''
                }
                startOpen={['waiting', 'disputed'].includes(shift.handover)}
              >
                <ShiftOpening
                  key={shift.handover}
                  shiftId={shift._id}
                  member
                  dark={dark}
                  onChanged={refresh}
                />
              </Section>
              <Section
                title="Closing stock count"
                note={shift.count === 'counting' ? 'counting' : ''}
                startOpen={shift.count === 'counting'}
              >
                <ShiftCount shiftId={shift._id} dark={dark} />
              </Section>
              <Section
                title="Stock issues"
                note={issueNote}
                startOpen={Boolean(focus || issueNote)}
              >
                <ShiftIssues
                  shiftId={shift._id}
                  focus={focus}
                  dark={dark}
                  onChanged={refresh}
                  refreshKey={JSON.stringify(shift.issues || {})}
                />
              </Section>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">No shift</h2>
          <p className="text-sm opacity-80">
            Shifts are on at this branch: you sell once a manager puts you on an
            open shift. Ask your manager.
          </p>
        </div>
      )}
    </motion.div>
  );
};

export default ShiftManagementSidebar;
