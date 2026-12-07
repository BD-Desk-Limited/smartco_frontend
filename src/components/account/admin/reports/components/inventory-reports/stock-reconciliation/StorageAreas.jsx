'use client';
import React, { useEffect, useState } from 'react';
import {
  FaArrowDown,
  FaArrowUp,
  FaCheck,
  FaPen,
  FaPlus,
  FaTimes,
  FaTrashAlt,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import {
  createStorageAreaService,
  fetchStorageAreasService,
  removeStorageAreaService,
  reorderStorageAreasService,
  updateStorageAreaService,
} from '@/services/stockSetupServices';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  A branch's storage areas, in the order someone walks them during a stock take:
    store        holds bulk (store room, freezer, cold room)
    work station holds WIP, what is in use (kitchen line, bar, a sales point)
  Branch managers (their branches) and admins with Materials Management set them up; others see
  them. Removing one keeps it on old counts.
*/
const KINDS = [
  { value: 'store', label: 'Store (bulk)' },
  { value: 'station', label: 'Work station (WIP)' },
];
const kindLabel = (kind) => KINDS.find((k) => k.value === kind)?.label || kind;
const input =
  'h-9 rounded-md border border-gray-border px-2 text-sm text-text-black';

const StorageAreas = ({ branch }) => {
  const [askConfirm, confirmModal] = useConfirm();
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const [draft, setDraft] = useState({ name: '', kind: 'store' });
  const [editing, setEditing] = useState(null); // { id, name, kind }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const key = `${branch}:${version}`;

  useEffect(() => {
    let live = true;
    fetchStorageAreasService(branch).then((response) => {
      if (live) {
        setResult({
          key: `${branch}:${version}`,
          data: response.data || null,
          error: response.error || null,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [branch, version]);

  const data = result.data;
  const loading = result.key !== key;
  const areas = data?.areas || [];
  const canManage = Boolean(data?.canManage);

  const run = async (call, after) => {
    setBusy(true);
    setMessage(null);
    const response = await call();
    setBusy(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return false;
    }
    setMessage({ error: false, text: response.message });
    after?.();
    setVersion((v) => v + 1);
    return true;
  };

  const add = (e) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      setMessage({ error: true, text: 'Give the area a name.' });
      return;
    }
    run(
      () =>
        createStorageAreaService({ branch, ...draft, name: draft.name.trim() }),
      () => setDraft({ name: '', kind: draft.kind })
    );
  };

  const move = (index, step) => {
    const ids = areas.map((a) => a._id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + step, 0, id);
    run(() => reorderStorageAreasService(branch, ids));
  };

  if (loading && !data) return <Spinner />;
  if (!data) {
    return <p className="text-sm text-error">{result.error}</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {confirmModal}
      {areas.length === 0 ? (
        <p className="text-sm text-text-gray">
          No storage areas yet.
          {canManage
            ? ' Add the places stock is kept, in the order you would walk them.'
            : ''}
        </p>
      ) : (
        <ol
          className={`flex flex-col divide-y divide-gray-border rounded-md border border-gray-border ${loading || busy ? 'opacity-60' : ''}`}
        >
          {areas.map((a, i) => (
            <li
              key={a._id}
              className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm"
            >
              <span className="w-6 text-text-gray">{i + 1}.</span>
              {editing?.id === a._id ? (
                <>
                  <input
                    value={editing.name}
                    maxLength={60}
                    onChange={(e) =>
                      setEditing({ ...editing, name: e.target.value })
                    }
                    aria-label="Area name"
                    className={`${input} flex-1 min-w-[10rem]`}
                  />
                  <select
                    value={editing.kind}
                    onChange={(e) =>
                      setEditing({ ...editing, kind: e.target.value })
                    }
                    aria-label="Kind"
                    className={input}
                  >
                    {KINDS.map((k) => (
                      <option key={k.value} value={k.value}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          updateStorageAreaService(a._id, {
                            name: editing.name.trim(),
                            kind: editing.kind,
                          }),
                        () => setEditing(null)
                      )
                    }
                    aria-label="Save"
                    className="h-9 w-9 rounded-md bg-brand-green text-white flex items-center justify-center"
                  >
                    <FaCheck />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    aria-label="Cancel"
                    className="h-9 w-9 rounded-md border border-gray-border flex items-center justify-center"
                  >
                    <FaTimes />
                  </button>
                </>
              ) : (
                <>
                  <span className="flex-1 min-w-[8rem] font-medium text-text-black">
                    {a.name}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${a.kind === 'station' ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'}`}
                  >
                    {kindLabel(a.kind)}
                  </span>
                  {canManage && (
                    <span className="flex gap-1">
                      <button
                        type="button"
                        disabled={busy || i === 0}
                        onClick={() => move(i, -1)}
                        aria-label={`Move ${a.name} up`}
                        className="h-8 w-8 rounded-md border border-gray-border flex items-center justify-center disabled:opacity-30"
                      >
                        <FaArrowUp />
                      </button>
                      <button
                        type="button"
                        disabled={busy || i === areas.length - 1}
                        onClick={() => move(i, 1)}
                        aria-label={`Move ${a.name} down`}
                        className="h-8 w-8 rounded-md border border-gray-border flex items-center justify-center disabled:opacity-30"
                      >
                        <FaArrowDown />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({ id: a._id, name: a.name, kind: a.kind })
                        }
                        aria-label={`Edit ${a.name}`}
                        className="h-8 w-8 rounded-md border border-gray-border flex items-center justify-center"
                      >
                        <FaPen />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          if (
                            await askConfirm(
                              `Remove ${a.name}? Counts already made there keep its name.`
                            )
                          ) {
                            run(() => removeStorageAreaService(a._id));
                          }
                        }}
                        aria-label={`Remove ${a.name}`}
                        className="h-8 w-8 rounded-md border border-red-300 text-red-700 flex items-center justify-center"
                      >
                        <FaTrashAlt />
                      </button>
                    </span>
                  )}
                </>
              )}
            </li>
          ))}
        </ol>
      )}

      {canManage && (
        <form onSubmit={add} className="flex flex-wrap items-center gap-2">
          <input
            value={draft.name}
            maxLength={60}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="e.g. Store room, Freezer, Kitchen line"
            aria-label="New area name"
            className={`${input} flex-1 min-w-[12rem]`}
          />
          <select
            value={draft.kind}
            onChange={(e) => setDraft({ ...draft, kind: e.target.value })}
            aria-label="Kind of area"
            className={input}
          >
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy}
            className="h-9 px-4 rounded-md bg-brand-blue text-white text-sm flex items-center gap-2 disabled:opacity-50"
          >
            <FaPlus /> Add area
          </button>
        </form>
      )}
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
};

export default StorageAreas;
