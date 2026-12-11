'use client';
import React, { useState } from 'react';
import Modal from '@/components/account/admin/ui/Modal';
import { changePermissionService } from '@/services/usersServices';
import { formatDay } from './permissionText';

/*
  One person, one permission: No / Has it / Has it and can give it to others.
  Shows who gave it and when. Saving returns the person's new row, and the grants to review when
  they lost something.
*/
const LEVELS = [
  { key: 'none', text: 'No', note: 'They do not have it.' },
  { key: 'has', text: 'Has it', note: 'They can use it.' },
  {
    key: 'give',
    text: 'Has it, can give it',
    note: 'They can use it, and give it to other admins.',
  },
];
const levelOf = (c) => (c?.canGrant ? 'give' : c?.granted ? 'has' : 'none');

const PermissionCellModal = ({ person, permission, onClose, onSaved }) => {
  const cell = person.cells[permission.name];
  const [level, setLevel] = useState(levelOf(cell));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    const { data, error: failed } = await changePermissionService(person._id, {
      accessName: permission.name,
      granted: level !== 'none',
      canGrant: level === 'give',
    });
    setSaving(false);
    if (failed) return setError(failed);
    onSaved(data);
  };

  return (
    <Modal onClose={onClose} label={`${permission.label}: ${person.fullName}`}>
      <div className="p-5 flex flex-col gap-4 text-sm">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">
            {permission.label}: {person.fullName}
          </h2>
          <p className="text-text-gray">{permission.about}</p>
          {cell?.granted && cell.grantedBy && (
            <p className="text-xs text-text-gray">
              Given by {cell.grantedBy.fullName}
              {cell.grantedOn ? ` on ${formatDay(cell.grantedOn)}` : ''}.
            </p>
          )}
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Permission</legend>
          {LEVELS.map((l) => (
            <label
              key={l.key}
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 cursor-pointer ${
                level === l.key
                  ? 'border-brand-blue bg-blue-50'
                  : 'border-gray-border'
              }`}
            >
              <input
                type="radio"
                name="level"
                value={l.key}
                checked={level === l.key}
                onChange={() => setLevel(l.key)}
                className="mt-1"
              />
              <span className="flex flex-col">
                <span className="font-medium">{l.text}</span>
                <span className="text-xs text-text-gray">{l.note}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {error && <p className="text-red-600">{error}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-md border border-gray-border text-text-gray"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || level === levelOf(cell)}
            className="h-9 px-4 rounded-md bg-brand-blue text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default PermissionCellModal;
