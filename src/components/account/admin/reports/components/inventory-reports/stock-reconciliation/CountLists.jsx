'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaPen, FaPlus, FaTrashAlt } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import { getAllMaterials } from '@/services/materialServices';
import {
  createCountListService,
  fetchCountListsService,
  removeCountListService,
  updateCountListService,
} from '@/services/stockSetupServices';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  A branch's count lists: saved groups of materials counted together, e.g. "Daily count" for the
  items checked every day. Starting a stock take, pick a list instead of choosing the materials
  each time. A stock take keeps the materials it started with, so changing a list later does not
  change it.
*/
const PREVIEW = 6;

// choose materials: search, tick; the ticked ones first
export const MaterialChecklist = ({ materials, picked, onChange }) => {
  const [search, setSearch] = useState('');
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return materials
      .filter((m) => !term || m.name.toLowerCase().includes(term))
      .sort(
        (a, b) =>
          Number(picked.includes(b._id)) - Number(picked.includes(a._id))
      );
  }, [materials, picked, search]);
  const toggle = (id) =>
    onChange(
      picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]
    );
  return (
    <div className="flex flex-col gap-2 rounded-md border border-gray-border p-2 bg-white">
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Find a material"
        aria-label="Find a material"
        className="h-9 rounded-md border border-gray-border px-2 text-sm"
      />
      <div className="max-h-56 overflow-y-auto flex flex-col gap-1 text-sm">
        {shown.length === 0 ? (
          <span className="text-text-gray">No materials match.</span>
        ) : (
          shown.map((m) => (
            <label key={m._id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={picked.includes(m._id)}
                onChange={() => toggle(m._id)}
              />
              <span className="capitalize">{m.name}</span>
            </label>
          ))
        )}
      </div>
      <span className="flex justify-between text-xs text-text-gray">
        <span>{picked.length} chosen</span>
        {picked.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-brand-blue hover:underline"
          >
            Clear
          </button>
        )}
      </span>
    </div>
  );
};

const CountLists = ({ branch }) => {
  const [askConfirm, confirmModal] = useConfirm();
  const [lists, setLists] = useState(null);
  const [materials, setMaterials] = useState(null);
  const [form, setForm] = useState(null); // { id: null | listId, name, picked }
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    fetchCountListsService(branch).then((r) => {
      if (!live) return;
      if (r.error) setMessage({ error: true, text: r.error });
      setLists(r.data || []);
    });
    return () => {
      live = false;
    };
  }, [branch]);

  // the materials to choose from, when a list is first opened for editing
  useEffect(() => {
    if (!form || materials) return undefined;
    let live = true;
    getAllMaterials().then((r) => {
      if (live)
        setMaterials((r.data || []).map((m) => ({ _id: m._id, name: m.name })));
    });
    return () => {
      live = false;
    };
  }, [form, materials]);

  if (!lists) return <Spinner />;

  const save = async () => {
    if (!form.name.trim()) {
      setMessage({ error: true, text: 'Give the list a name.' });
      return;
    }
    if (!form.picked.length) {
      setMessage({ error: true, text: 'Choose the materials on the list.' });
      return;
    }
    setBusy(true);
    setMessage(null);
    const body = { name: form.name.trim(), materials: form.picked };
    const r = form.id
      ? await updateCountListService(form.id, body)
      : await createCountListService({ ...body, branch });
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setLists((all) =>
      (form.id
        ? all.map((l) => (l._id === form.id ? r.data : l))
        : [...all, r.data]
      ).sort((a, b) => a.name.localeCompare(b.name))
    );
    setForm(null);
    setMessage({ error: false, text: r.message });
  };

  const remove = async (list) => {
    if (
      !(await askConfirm(
        `Remove ${list.name}? Stock takes started from it are not changed.`
      ))
    )
      return;
    setBusy(true);
    setMessage(null);
    const r = await removeCountListService(list._id);
    setBusy(false);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setLists((all) => all.filter((l) => l._id !== list._id));
    setMessage({ error: false, text: r.message });
  };

  const editor = (
    <div className="flex flex-col gap-2 rounded-md bg-gray-50 border border-gray-border p-3">
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Name</span>
        <input
          value={form?.name || ''}
          maxLength={60}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="e.g. Daily count"
          className="h-9 rounded-md border border-gray-border px-2 bg-white"
        />
      </label>
      <span className="text-sm font-medium">Materials</span>
      {!materials ? (
        <Spinner />
      ) : (
        <MaterialChecklist
          materials={materials}
          picked={form?.picked || []}
          onChange={(picked) => setForm({ ...form, picked })}
        />
      )}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setForm(null)}
          className="h-9 px-3 text-sm text-text-gray hover:underline"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="h-9 px-4 rounded-md bg-brand-blue text-white text-sm disabled:opacity-50"
        >
          {busy ? 'Saving…' : form?.id ? 'Save' : 'Save list'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3 text-text-black">
      {confirmModal}
      {lists.length === 0 && !form && (
        <p className="text-sm text-text-gray">
          No count lists yet. Make one for the items you count often, e.g.
          &quot;Daily count&quot;.
        </p>
      )}
      <ul className="flex flex-col divide-y divide-gray-border">
        {lists.map((l) =>
          form?.id === l._id ? (
            <li key={l._id} className="py-2">
              {editor}
            </li>
          ) : (
            <li
              key={l._id}
              className="py-2 flex flex-wrap items-start justify-between gap-2 text-sm"
            >
              <span className="flex flex-col min-w-0">
                <span className="font-semibold">
                  {l.name}{' '}
                  <span className="font-normal text-text-gray">
                    · {l.materials.length} material
                    {l.materials.length === 1 ? '' : 's'}
                  </span>
                </span>
                <span className="text-xs text-text-gray capitalize">
                  {l.materials
                    .slice(0, PREVIEW)
                    .map((m) => m.name)
                    .join(', ')}
                  {l.materials.length > PREVIEW
                    ? ` and ${l.materials.length - PREVIEW} more`
                    : ''}
                </span>
              </span>
              <span className="flex gap-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setMessage(null);
                    setForm({
                      id: l._id,
                      name: l.name,
                      picked: l.materials.map((m) => m._id),
                    });
                  }}
                  aria-label={`Edit ${l.name}`}
                  className="h-8 w-8 rounded-md border border-gray-border flex items-center justify-center"
                >
                  <FaPen />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(l)}
                  aria-label={`Remove ${l.name}`}
                  className="h-8 w-8 rounded-md border border-red-300 text-red-700 flex items-center justify-center"
                >
                  <FaTrashAlt />
                </button>
              </span>
            </li>
          )
        )}
      </ul>
      {form && form.id === null ? (
        editor
      ) : (
        <button
          type="button"
          onClick={() => {
            setMessage(null);
            setForm({ id: null, name: '', picked: [] });
          }}
          className="self-start h-9 px-3 rounded-md border border-brand-blue text-brand-blue text-sm flex items-center gap-2"
        >
          <FaPlus /> New count list
        </button>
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

export default CountLists;
