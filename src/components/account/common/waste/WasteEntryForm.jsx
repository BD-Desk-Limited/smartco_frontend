'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  fetchWasteOptionsService,
  recordWasteService,
} from '@/services/wasteServices';

/*
  Record stock lost outside production (the sales point and Manager > Waste): what, how much, why.
  Staff's entries wait for a branch manager's approval; a manager's are approved at once (the server
  decides). Waste in production is recorded on the conversion instead.
    branches: [{ _id, name }] the person can record at; onRecorded(message) after saving
    dark: the sales point's dark theme
*/
const field = (dark) =>
  `h-10 w-full rounded-md border px-3 text-sm ${dark ? 'bg-gray-800 border-gray-600 text-white' : 'bg-white border-gray-border text-text-black'}`;

const WasteEntryForm = ({ branches = [], onRecorded, dark = false }) => {
  const [options, setOptions] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [form, setForm] = useState({
    branch: '',
    material: '',
    quantity: '',
    reason: '',
    note: '',
  });
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const branch = form.branch || branches[0]?._id || '';

  useEffect(() => {
    let live = true;
    fetchWasteOptionsService().then((response) => {
      if (!live) return;
      if (response.error) setLoadError(response.error);
      else setOptions(response.data);
    });
    return () => {
      live = false;
    };
  }, []);

  const materials = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (options?.materials || []).filter(
      (m) => !term || m.name.toLowerCase().includes(term)
    );
  }, [options, search]);
  const chosen = (options?.materials || []).find(
    (m) => m._id === form.material
  );

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (!form.material)
      return setMessage({ error: true, text: 'Choose what was wasted.' });
    if (!(Number(form.quantity) > 0)) {
      return setMessage({ error: true, text: 'Enter how much was wasted.' });
    }
    if (!form.reason)
      return setMessage({ error: true, text: 'Choose a reason.' });
    if (form.reason === 'other' && !form.note.trim()) {
      return setMessage({ error: true, text: 'Say what happened.' });
    }
    setSaving(true);
    const response = await recordWasteService({
      branch,
      material: form.material,
      quantity: Number(form.quantity),
      reason: form.reason,
      note: form.note.trim() || undefined,
    });
    setSaving(false);
    if (response.error)
      return setMessage({ error: true, text: response.error });
    setMessage({ error: false, text: response.message });
    setForm((f) => ({ ...f, material: '', quantity: '', note: '' }));
    setSearch('');
    onRecorded?.(response.message);
  };

  if (loadError) return <p className="text-sm text-error">{loadError}</p>;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {branches.length > 1 && (
          <label className="flex flex-col gap-1 text-sm">
            Branch
            <select
              value={branch}
              onChange={(e) => setForm({ ...form, branch: e.target.value })}
              className={field(dark)}
            >
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          What was wasted
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search materials"
            className={field(dark)}
            aria-label="Search materials"
          />
          <select
            value={form.material}
            onChange={(e) => setForm({ ...form, material: e.target.value })}
            className={field(dark)}
            disabled={!options}
            aria-label="Material"
          >
            <option value="">
              {options ? 'Choose a material' : 'Loading…'}
            </option>
            {materials.map((m) => (
              <option key={m._id} value={m._id}>
                {m.name}
                {m.prepared ? ' (prepared)' : ''}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          How much
          <span className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: e.target.value })}
              placeholder="0"
              className={field(dark)}
            />
            <span className="text-sm whitespace-nowrap opacity-70">
              {chosen?.unit}
            </span>
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Why
          <select
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            className={field(dark)}
          >
            <option value="">Choose a reason</option>
            {(options?.reasons || []).map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          {form.reason === 'other' ? 'What happened' : 'Note (optional)'}
          <input
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
            maxLength={500}
            placeholder="e.g. found mouldy at opening"
            className={field(dark)}
          />
        </label>
      </div>
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-error' : 'text-green-600'}`}
        >
          {message.text}
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving || !options || !branch}
          className="h-10 px-5 rounded-md bg-brand-green text-white text-sm hover:bg-green-shadow1 disabled:opacity-50"
        >
          {saving ? 'Recording…' : 'Record waste'}
        </button>
      </div>
    </form>
  );
};

export default WasteEntryForm;
