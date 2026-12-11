'use client';
import React, { useState } from 'react';
import Modal from '@/components/account/admin/ui/Modal';
import { applyGrantReviewService } from '@/services/usersServices';
import { formatDay } from './permissionText';

/*
  After someone loses a permission (or the right to give it), the permissions they gave others stay.
  Here an admin decides, person by person: keep it (the admin is now recorded as the one who gave it)
  or take it away. Every row starts on "Keep". "Decide later" closes; the list can be opened again
  from the Permissions page.
    from: { _id, fullName }   items: [{ user, accessName, label, grantedOn, mine? }]
*/
const key = (i) => `${i.user._id}:${i.accessName}`;

const GrantReviewModal = ({ from, items, onClose, onDone }) => {
  const [keep, setKeep] = useState(() =>
    Object.fromEntries(items.map((i) => [key(i), true]))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const mine = items.filter((i) => i.mine !== false);

  const save = async () => {
    setSaving(true);
    setError(null);
    const { data, error: failed } = await applyGrantReviewService(
      from._id,
      mine.map((i) => ({
        user: i.user._id,
        accessName: i.accessName,
        keep: keep[key(i)],
      }))
    );
    setSaving(false);
    if (failed) return setError(failed);
    setResult(data);
    onDone?.(data);
  };

  if (result) {
    const kept = result.done.filter((d) => d.kept).length;
    const taken = result.done.length - kept;
    return (
      <Modal onClose={onClose} label="Review saved">
        <div className="p-5 flex flex-col gap-3 text-sm">
          <h2 className="text-lg font-semibold">Review saved</h2>
          <p>
            {kept} kept, {taken} taken away.
          </p>
          {result.skipped.length > 0 && (
            <ul className="list-disc pl-5 text-text-gray">
              {result.skipped.map((s) => (
                <li key={`${s.user._id}:${s.accessName}`}>
                  {s.user.fullName}: {s.reason}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={onClose}
            className="self-end h-9 px-4 rounded-md bg-brand-blue text-white"
          >
            OK
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal onClose={onClose} label="Review permissions" size="lg">
      <div className="p-4 sm:p-5 flex flex-col gap-4 text-sm sm:min-w-[32rem]">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">
            Permissions {from.fullName} gave to others
          </h2>
          <p className="text-text-gray">
            {from.fullName} can no longer give these permissions. The people
            below still have them. For each one, choose:
          </p>
          <ul className="text-text-gray list-disc pl-5">
            <li>
              <span className="font-medium text-text-black">Keep</span>: they
              keep it, and you are now recorded as the one who gave it.
            </li>
            <li>
              <span className="font-medium text-text-black">Take away</span>:
              they lose it.
            </li>
          </ul>
        </div>

        <ul className="flex flex-col divide-y divide-gray-border border border-gray-border rounded-lg">
          {items.map((i) => {
            const k = key(i);
            const can = i.mine !== false;
            return (
              <li
                key={k}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
              >
                <div className="flex flex-col">
                  <span className="font-medium">{i.user.fullName}</span>
                  <span className="text-xs text-text-gray">
                    {i.label}
                    {i.grantedOn ? `, given ${formatDay(i.grantedOn)}` : ''}
                  </span>
                </div>
                {can ? (
                  <div className="flex rounded-md border border-gray-border overflow-hidden">
                    {[
                      [true, 'Keep'],
                      [false, 'Take away'],
                    ].map(([value, text]) => (
                      <button
                        key={text}
                        type="button"
                        onClick={() => setKeep((m) => ({ ...m, [k]: value }))}
                        aria-pressed={keep[k] === value}
                        className={`px-3 py-1.5 text-sm ${
                          keep[k] === value
                            ? value
                              ? 'bg-brand-green text-white'
                              : 'bg-red-600 text-white'
                            : 'text-text-gray hover:bg-gray-shadow10'
                        }`}
                      >
                        {text}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs text-text-gray">
                    You cannot give this. Ask another admin.
                  </span>
                )}
              </li>
            );
          })}
        </ul>

        {error && <p className="text-red-600">{error}</p>}

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-md border border-gray-border text-text-gray"
          >
            Decide later
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || mine.length === 0}
            className="h-9 px-4 rounded-md bg-brand-blue text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default GrantReviewModal;
