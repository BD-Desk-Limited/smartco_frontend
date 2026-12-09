'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaTimes } from 'react-icons/fa';
import {
  getAllMaterials,
  getMaterialCategories,
} from '@/services/materialServices';
import {
  createCountListService,
  fetchCountListsService,
  fetchStorageAreasService,
} from '@/services/stockSetupServices';
import { startStockTakeService } from '@/services/stockTakeServices';

/*
  Start a stock take at a branch: a full count or a spot check, of everything, a saved count list
  (e.g. "Daily count"), or some categories, storage areas or materials (which can be saved as a
  count list for next time). Blind by default (counters do not see what the system
  expects). onStarted(stockTake) opens it for counting; onOpenExisting(id) when the branch already
  has one open.
*/
const SCOPES = [
  { value: 'all', label: 'Everything' },
  { value: 'list', label: 'A count list' },
  { value: 'categories', label: 'Some categories' },
  { value: 'areas', label: 'Some storage areas' },
  { value: 'materials', label: 'Chosen materials' },
];

const StartStockTake = ({
  branches,
  branch: initialBranch,
  onClose,
  onStarted,
  onOpenExisting,
}) => {
  const [form, setForm] = useState({
    branch: initialBranch || branches[0]?._id || '',
    kind: 'full',
    scope: 'all',
    picked: [],
    blind: true,
    staffBulk: false,
    note: '',
    saveAs: false,
    listName: '',
  });
  const [options, setOptions] = useState({});
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(null);

  // what can be picked for the chosen scope (areas and lists depend on the branch)
  const optionsKey = ['areas', 'list'].includes(form.scope)
    ? `${form.scope}:${form.branch}`
    : form.scope;
  useEffect(() => {
    if (form.scope === 'all' || options[optionsKey]) return undefined;
    let live = true;
    const load =
      form.scope === 'categories'
        ? getMaterialCategories().then((r) => r.data || [])
        : form.scope === 'materials'
          ? getAllMaterials().then((r) => r.data || [])
          : form.scope === 'list'
            ? fetchCountListsService(form.branch).then((r) => r.data || [])
            : fetchStorageAreasService(form.branch).then(
                (r) => r.data?.areas || []
              );
    load.then((list) => {
      if (live) {
        setOptions((o) => ({
          ...o,
          [optionsKey]: list.map((x) => ({
            _id: x._id,
            name: x.name,
            count: x.materials?.length,
          })),
        }));
      }
    });
    return () => {
      live = false;
    };
  }, [form.scope, form.branch, optionsKey, options]);

  const choices = useMemo(() => {
    const list = options[optionsKey] || [];
    const term = search.trim().toLowerCase();
    return term
      ? list.filter((x) => x.name.toLowerCase().includes(term))
      : list;
  }, [options, optionsKey, search]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggle = (id) =>
    set({
      picked:
        form.scope === 'list'
          ? [id]
          : form.picked.includes(id)
            ? form.picked.filter((x) => x !== id)
            : [...form.picked, id],
    });

  const start = async () => {
    setProblem(null);
    if (form.scope !== 'all' && !form.picked.length) {
      setProblem('Choose what to count.');
      return;
    }
    const saving = form.scope === 'materials' && form.saveAs;
    if (saving && !form.listName.trim()) {
      setProblem('Name the count list, e.g. Daily count.');
      return;
    }
    setBusy(true);
    let scope =
      form.scope === 'all'
        ? { type: 'all' }
        : form.scope === 'list'
          ? { type: 'list', list: form.picked[0] }
          : { type: form.scope, [form.scope]: form.picked };
    if (saving) {
      const saved = await createCountListService({
        branch: form.branch,
        name: form.listName.trim(),
        materials: form.picked,
      });
      if (saved.error) {
        setBusy(false);
        setProblem(saved.error);
        return;
      }
      scope = { type: 'list', list: saved.data._id };
      // saved: the lists are loaded afresh next time; if starting fails, it is not saved twice
      setOptions((o) => ({ ...o, [`list:${form.branch}`]: undefined }));
      set({ saveAs: false });
    }
    const response = await startStockTakeService({
      branch: form.branch,
      kind: form.kind,
      scope,
      blind: form.blind,
      staffBulk: form.staffBulk,
      note: form.note.trim() || undefined,
    });
    setBusy(false);
    if (response.error) {
      setProblem(response.error);
      if (response.openId) set({ existing: response.openId });
      return;
    }
    onStarted(response.data);
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Start a stock take"
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full h-full sm:h-auto sm:max-h-[90dvh] sm:max-w-lg sm:rounded-xl p-4 flex flex-col gap-4 overflow-y-auto text-text-black"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Start a stock take</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 text-text-gray hover:text-text-black"
          >
            <FaTimes />
          </button>
        </div>

        {branches.length > 1 && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Branch</span>
            <select
              value={form.branch}
              onChange={(e) => set({ branch: e.target.value, picked: [] })}
              className="h-10 rounded-md border border-gray-border px-2"
            >
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="font-medium mb-1">Kind</legend>
          <label className="flex items-start gap-2">
            <input
              type="radio"
              checked={form.kind === 'full'}
              onChange={() => set({ kind: 'full' })}
              className="mt-1"
            />
            <span>
              Full count
              <span className="block text-xs text-text-gray">
                Count everything in the scope.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input
              type="radio"
              checked={form.kind === 'spot'}
              onChange={() => set({ kind: 'spot' })}
              className="mt-1"
            />
            <span>
              Spot check
              <span className="block text-xs text-text-gray">
                A quick check of a few items; sales carry on.
              </span>
            </span>
          </label>
        </fieldset>

        <fieldset className="flex flex-col gap-2 text-sm">
          <legend className="font-medium mb-1">What to count</legend>
          <div className="flex flex-wrap gap-2">
            {SCOPES.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => set({ scope: s.value, picked: [] })}
                aria-pressed={form.scope === s.value}
                className={`h-9 px-3 rounded-full border text-sm ${form.scope === s.value ? 'border-brand-blue bg-blue-50 text-brand-blue font-semibold' : 'border-gray-border'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          {form.scope !== 'all' && (
            <div className="flex flex-col gap-2 rounded-md border border-gray-border p-2">
              {(options[optionsKey]?.length || 0) > 8 && (
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search"
                  aria-label="Search"
                  className="h-9 rounded-md border border-gray-border px-2"
                />
              )}
              <div className="max-h-56 overflow-y-auto flex flex-col gap-1">
                {!options[optionsKey] ? (
                  <span className="text-text-gray">Loading…</span>
                ) : choices.length === 0 ? (
                  <span className="text-text-gray">
                    {form.scope === 'areas'
                      ? 'This branch has no storage areas yet.'
                      : form.scope === 'list'
                        ? 'This branch has no count lists yet. Choose materials and save them as a list, or set lists up under "Set up for quick counting".'
                        : 'Nothing to choose.'}
                  </span>
                ) : (
                  choices.map((x) => (
                    <label key={x._id} className="flex items-center gap-2">
                      <input
                        type={form.scope === 'list' ? 'radio' : 'checkbox'}
                        name="scope-choice"
                        checked={form.picked.includes(x._id)}
                        onChange={() => toggle(x._id)}
                      />
                      <span className="capitalize">{x.name}</span>
                      {x.count !== undefined && (
                        <span className="text-xs text-text-gray">
                          {x.count} material{x.count === 1 ? '' : 's'}
                        </span>
                      )}
                    </label>
                  ))
                )}
              </div>
              {form.picked.length > 0 && form.scope !== 'list' && (
                <span className="text-xs text-text-gray">
                  {form.picked.length} chosen
                </span>
              )}
              {form.scope === 'materials' && form.picked.length > 0 && (
                <div className="flex flex-col gap-2 border-t border-gray-border pt-2">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.saveAs}
                      onChange={(e) => set({ saveAs: e.target.checked })}
                    />
                    Save these as a count list for next time
                  </label>
                  {form.saveAs && (
                    <input
                      value={form.listName}
                      maxLength={60}
                      onChange={(e) => set({ listName: e.target.value })}
                      placeholder="List name, e.g. Daily count"
                      aria-label="List name"
                      className="h-9 rounded-md border border-gray-border px-2"
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </fieldset>

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.blind}
            onChange={(e) => set({ blind: e.target.checked })}
            className="mt-1"
          />
          <span>
            Blind count
            <span className="block text-xs text-text-gray">
              Counters do not see what the system expects, so they count rather
              than confirm. The review shows the differences.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.staffBulk}
            onChange={(e) => set({ staffBulk: e.target.checked })}
            className="mt-1"
          />
          <span>
            Staff may count the stores too
            <span className="block text-xs text-text-gray">
              Staff always count what is in use at their work station (WIP).
              Tick this to let them count bulk in the stores as well, e.g. in a
              big store. A manager approves every staff count.
            </span>
          </span>
        </label>

        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Note (optional)</span>
          <input
            value={form.note}
            maxLength={500}
            onChange={(e) => set({ note: e.target.value })}
            placeholder="e.g. Month-end count"
            className="h-10 rounded-md border border-gray-border px-2"
          />
        </label>

        {problem && (
          <p role="alert" className="text-sm text-error">
            {problem}{' '}
            {form.existing && (
              <button
                type="button"
                onClick={() => onOpenExisting(form.existing)}
                className="underline text-brand-blue"
              >
                Open it
              </button>
            )}
          </p>
        )}
        <div className="flex justify-end gap-2 mt-auto sm:mt-0">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 text-sm text-text-gray hover:underline"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={start}
            disabled={busy || !form.branch}
            className="h-10 px-5 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
          >
            {busy ? 'Starting…' : 'Start counting'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default StartStockTake;
