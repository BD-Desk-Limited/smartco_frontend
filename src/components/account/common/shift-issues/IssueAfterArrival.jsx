'use client';
import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/authContext';
import { fetchShiftsService } from '@/services/shiftServices';
import { GiveForm } from './ShiftIssues';

/*
  Stock just arrived at a branch (a purchase, an incoming transfer) goes into the bulk store. If a
  shift is open there, the person is asked whether to issue some or all of it to the work station
  now (each line can be changed or removed); it then waits for the receiver's signature.
  Nothing shows when no shift is open there (or the person does not run shifts at the branch).
    arrival  { branch, items: [{ material, quantity }], source: { kind: purchase | transfer, id } }
*/
const IssueAfterArrival = ({ arrival, onClose }) => {
  const { user } = useAuth();
  const [shifts, setShifts] = useState({ key: null, list: [] });
  const [chosen, setChosen] = useState('');
  const [done, setDone] = useState(null);
  const key = arrival ? `${arrival.branch}_${arrival.source?.id || ''}` : null;

  useEffect(() => {
    if (!arrival?.branch) return undefined;
    let live = true;
    fetchShiftsService({ branch: arrival.branch, status: 'open' }).then((r) => {
      if (live) setShifts({ key, list: r.data || [] });
    });
    return () => {
      live = false;
    };
  }, [arrival?.branch, key]);

  const list = shifts.key === key ? shifts.list : [];
  if (!arrival || !list.length) return null;
  const shift = list.find((s) => s._id === chosen) || list[0];
  const items = (arrival.items || [])
    .filter((i) => i.material && Number(i.quantity) > 0)
    .map((i) => ({
      material: String(i.material),
      quantity: String(i.quantity),
    }));

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#f5f6f8] text-text-black p-4 flex flex-col gap-3 shadow-xl">
        <div>
          <h2 className="text-lg font-semibold">
            Issue some to the work station?
          </h2>
          <p className="text-sm text-text-gray">
            This {arrival.source?.kind || 'stock'} went into the bulk store.{' '}
            {list.length === 1
              ? `${shift.name} is open here.`
              : `${list.length} shifts are open here.`}{' '}
            Change the quantities, or remove what stays in the store.
          </p>
        </div>
        {list.length > 1 && (
          <select
            value={shift._id}
            onChange={(e) => setChosen(e.target.value)}
            aria-label="Shift"
            className="h-9 rounded-md border border-gray-border px-2 text-sm bg-white"
          >
            {list.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} ({s.number})
              </option>
            ))}
          </select>
        )}
        {done ? (
          <p role="status" className="text-sm text-green-700">
            {done}
          </p>
        ) : (
          <GiveForm
            key={shift._id}
            shiftId={shift._id}
            members={shift.members.map((m) => ({
              _id: m.user._id,
              name: m.user.name,
              position: m.position,
            }))}
            meId={user?._id ? String(user._id) : null}
            initial={items}
            source={arrival.source}
            onDone={(r) => setDone(r.message)}
          />
        )}
        <button
          type="button"
          onClick={onClose}
          className="self-end h-9 px-4 rounded-md border border-gray-border bg-white text-sm"
        >
          {done ? 'Done' : 'Not now'}
        </button>
      </div>
    </div>
  );
};

export default IssueAfterArrival;
