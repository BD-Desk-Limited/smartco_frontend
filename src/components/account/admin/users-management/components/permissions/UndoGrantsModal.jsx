'use client';
import React, { useState } from 'react';
import Modal from '@/components/account/admin/ui/Modal';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import { undoGrantsService } from '@/services/usersServices';
import { formatDay } from './permissionText';

/*
  Undo what one person gave in the last few days (for example, an admin who gave out permissions
  they should not have). First the list, then "Undo". Each item: the permission taken away, or only
  the right to give it to others. Items this admin cannot change are shown, with the reason.
*/
const UndoGrantsModal = ({ person, onClose, onDone }) => {
  const [days, setDays] = useState('7');
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirm, confirmModal] = useConfirm();
  const n = Math.floor(Number(days));
  const validDays = n >= 1 && n <= 365;

  const find = async () => {
    setBusy(true);
    setError(null);
    const { data, error: failed } = await undoGrantsService(person._id, n);
    setBusy(false);
    if (failed) return setError(failed);
    setPreview(data);
  };

  const undo = async () => {
    const count = preview.items.filter((i) => !i.blocked).length;
    const yes = await confirm({
      title: 'Undo these?',
      message: `${count} change${count === 1 ? '' : 's'} by ${person.fullName} will be undone.`,
      confirmText: 'Undo',
      danger: true,
    });
    if (!yes) return;
    setBusy(true);
    setError(null);
    const { data, error: failed } = await undoGrantsService(
      person._id,
      n,
      true
    );
    setBusy(false);
    if (failed) return setError(failed);
    setResult(data);
    onDone?.(data);
  };

  const undoable = preview?.items.filter((i) => !i.blocked) || [];

  return (
    <Modal onClose={onClose} label="Undo recent grants" size="lg">
      <div className="p-4 sm:p-5 flex flex-col gap-4 text-sm sm:min-w-[32rem]">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">
            Undo what {person.fullName} gave
          </h2>
          <p className="text-text-gray">
            Find the permissions {person.fullName} gave others in the last few
            days, and take them back.
          </p>
        </div>

        {result ? (
          <>
            <p>
              {result.done.length
                ? `${result.done.length} undone.`
                : 'Nothing was undone.'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="self-end h-9 px-4 rounded-md bg-brand-blue text-white"
            >
              OK
            </button>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1 text-xs text-text-gray">
                Last
                <span className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={days}
                    onChange={(e) => {
                      setDays(e.target.value);
                      setPreview(null);
                    }}
                    className="h-9 w-20 rounded-md border border-gray-border px-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green"
                  />
                  <span className="text-sm text-text-black">days</span>
                </span>
              </label>
              <button
                type="button"
                onClick={find}
                disabled={!validDays || busy}
                className="h-9 px-4 rounded-md border border-brand-blue text-brand-blue disabled:opacity-50"
              >
                Find
              </button>
            </div>

            {preview &&
              (preview.items.length === 0 ? (
                <p className="text-text-gray">
                  {person.fullName} gave nothing in the last {preview.days} day
                  {preview.days === 1 ? '' : 's'} that others still have.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-gray-border border border-gray-border rounded-lg">
                  {preview.items.map((i) => (
                    <li
                      key={`${i.user._id}:${i.accessName}:${i.kind}`}
                      className={`flex flex-col px-3 py-2 ${i.blocked ? 'opacity-60' : ''}`}
                    >
                      <span>
                        <span className="font-medium">{i.user.fullName}</span>
                        {': '}
                        {i.kind === 'granted'
                          ? `take away "${i.label}"`
                          : `stop giving "${i.label}" to others (they keep it)`}
                      </span>
                      <span className="text-xs text-text-gray">
                        {formatDay(i.on)}
                        {i.blocked ? ` · ${i.blocked}` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              ))}

            {error && <p className="text-red-600">{error}</p>}

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 rounded-md border border-gray-border text-text-gray"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={undo}
                disabled={busy || undoable.length === 0}
                className="h-9 px-4 rounded-md bg-red-600 text-white disabled:opacity-50"
              >
                Undo {undoable.length || ''}
              </button>
            </div>
          </>
        )}
      </div>
      {confirmModal}
    </Modal>
  );
};

export default UndoGrantsModal;
