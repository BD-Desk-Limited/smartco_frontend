'use client';
import React, {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { FaBarcode, FaCamera, FaPlus, FaTimes } from 'react-icons/fa';
import CameraScanner from '@/components/account/common/CameraScanner';
import { cameraAvailable } from '@/utilities/barcodeReader';
import {
  fetchWasteOptionsService,
  recordWasteBatchService,
} from '@/services/wasteServices';
import { lookupMaterialBarcodeService } from '@/services/stockSetupServices';

/*
  Record stock lost outside production (the sales point and Manager > Waste), several at once: a
  table with a row per item (what, how much, in its unit or in packs, why, a note). Rows can be
  added by hand or by scanning a barcode (a scanner, or the camera): a pack's barcode fills in one
  pack. Everything is checked first; if a row has a problem nothing is recorded and that row says
  why. Staff's entries wait for a branch manager's approval; a manager's are approved at once (the
  server decides). Waste in production is recorded on the conversion instead.
    branches: [{ _id, name }] the person can record at; onRecorded(message) after saving
    dark: the sales point's dark theme
*/
const field = (dark) =>
  `h-10 w-full rounded-md border px-2 text-sm ${dark ? 'bg-gray-800 border-gray-600 text-white' : 'bg-white border-gray-border text-text-black'}`;
const noSubscription = () => () => {};
let nextKey = 1;
const emptyRow = (reason = '') => ({
  key: nextKey++,
  text: '',
  material: '',
  quantity: '',
  per: '', // '' = the material's unit, else a pack id
  reason,
  note: '',
});
const filled = (r) => r.material || r.text.trim() || r.quantity !== '';

const WasteEntryForm = ({ branches = [], onRecorded, dark = false }) => {
  const listId = useId();
  const [options, setOptions] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [branchPick, setBranchPick] = useState('');
  const [rows, setRows] = useState(() => [emptyRow()]);
  const [problems, setProblems] = useState({}); // row key -> message
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [scan, setScan] = useState('');
  const [scanNote, setScanNote] = useState(null);
  const [camera, setCamera] = useState(false);
  const scanRef = useRef(null);
  const canCamera = useSyncExternalStore(
    noSubscription,
    cameraAvailable,
    () => false
  );
  const branch = branchPick || branches[0]?._id || '';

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

  const materials = useMemo(() => options?.materials || [], [options]);
  const byId = useMemo(
    () => new Map(materials.map((m) => [m._id, m])),
    [materials]
  );
  const byName = useMemo(
    () => new Map(materials.map((m) => [m.name.toLowerCase(), m])),
    [materials]
  );
  // the packs a material is used in at this branch
  const packsOf = (m) =>
    (m?.packs || []).filter(
      (p) => !p.branches?.length || p.branches.includes(branch)
    );

  const update = (key, patch) => {
    setRows((list) =>
      list.map((r) => (r.key === key ? { ...r, ...patch } : r))
    );
    setProblems((p) => {
      if (!p[key]) return p;
      const next = { ...p };
      delete next[key];
      return next;
    });
  };
  const pickText = (key, text) => {
    const m = byName.get(text.trim().toLowerCase());
    update(key, { text, material: m?._id || '', per: '' });
  };
  const addRow = () =>
    setRows((list) => [...list, emptyRow(list[list.length - 1]?.reason || '')]);
  const removeRow = (key) =>
    setRows((list) =>
      list.length === 1 ? [emptyRow()] : list.filter((r) => r.key !== key)
    );

  // a scanned barcode: fills the last empty row, or adds one
  const takeCode = async (raw) => {
    const code = String(raw || '').trim();
    if (!code) return;
    setScanNote(null);
    const response = await lookupMaterialBarcodeService(code, branch);
    if (response.error || !response.data?.material) {
      setScanNote({
        error: true,
        text: response.error || `Nothing has the barcode ${code}.`,
      });
      return;
    }
    const { material, pack } = response.data;
    const m = byId.get(String(material._id));
    if (!m) {
      setScanNote({
        error: true,
        text: `${material.name} cannot be recorded as waste.`,
      });
      return;
    }
    const row = {
      text: m.name,
      material: m._id,
      per: pack ? String(pack._id) : '',
      quantity: pack ? '1' : '',
    };
    setRows((list) => {
      const last = list[list.length - 1];
      if (last && !filled(last)) {
        return list.map((r) => (r.key === last.key ? { ...r, ...row } : r));
      }
      return [...list, { ...emptyRow(last?.reason || ''), ...row }];
    });
    setScanNote({
      error: false,
      text: `Added ${pack ? `1 ${pack.name} of ` : ''}${m.name}${pack ? '' : ': enter how much'}.`,
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    const used = rows.filter(filled);
    if (!used.length) {
      return setMessage({ error: true, text: 'Add what was wasted.' });
    }
    // what is wrong before sending (the server checks it all again)
    const found = {};
    for (const r of used) {
      if (!r.material) found[r.key] = 'Choose a material from the list.';
      else if (!(Number(r.quantity) > 0)) found[r.key] = 'Enter how much.';
      else if (!r.reason) found[r.key] = 'Choose a reason.';
      else if (r.reason === 'other' && !r.note.trim())
        found[r.key] = 'Say what happened.';
    }
    setProblems(found);
    if (Object.keys(found).length) {
      return setMessage({
        error: true,
        text: 'Some rows need fixing. Nothing was recorded.',
      });
    }
    setSaving(true);
    const response = await recordWasteBatchService({
      branch,
      rows: used.map((r) => {
        const pack = packsOf(byId.get(r.material)).find((p) => p._id === r.per);
        return {
          material: r.material,
          quantity: Number(r.quantity) * (pack ? Number(pack.quantity) : 1),
          reason: r.reason,
          note: r.note.trim() || undefined,
        };
      }),
    });
    setSaving(false);
    if (response.error) {
      if (response.rows?.length) {
        setProblems(
          Object.fromEntries(
            response.rows.map((p) => [used[p.index]?.key, p.message])
          )
        );
      }
      return setMessage({ error: true, text: response.error });
    }
    setMessage({ error: false, text: response.message });
    setRows([emptyRow(used[used.length - 1]?.reason || '')]);
    setProblems({});
    onRecorded?.(response.message);
  };

  if (loadError) return <p className="text-sm text-error">{loadError}</p>;
  const reasons = options?.reasons || [];
  const count = rows.filter(filled).length;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <datalist id={listId}>
        {materials.map((m) => (
          <option key={m._id} value={m.name}>
            {m.prepared ? 'Prepared' : m.unit}
          </option>
        ))}
      </datalist>

      <div className="flex flex-wrap items-end gap-3">
        {branches.length > 1 && (
          <label className="flex flex-col gap-1 text-sm min-w-[10rem]">
            Branch
            <select
              value={branch}
              onChange={(e) => setBranchPick(e.target.value)}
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
        <label className="flex flex-col gap-1 text-sm flex-1 min-w-[14rem]">
          Scan a barcode to add a row
          <span className="flex gap-2">
            <span className="relative flex-1">
              <FaBarcode className="absolute left-3 top-1/2 -translate-y-1/2 opacity-60" />
              <input
                ref={scanRef}
                value={scan}
                onChange={(e) => setScan(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  e.preventDefault(); // a scanner ends with Enter: never submits
                  takeCode(scan);
                  setScan('');
                }}
                placeholder="Scan, or type a barcode and press Enter"
                disabled={!options}
                className={`${field(dark)} pl-9`}
              />
            </span>
            {canCamera && (
              <button
                type="button"
                onClick={() => setCamera(true)}
                disabled={!options}
                className={`h-10 px-3 rounded-md border text-sm flex items-center gap-2 ${dark ? 'border-gray-600' : 'border-gray-border'}`}
              >
                <FaCamera /> Camera
              </button>
            )}
          </span>
        </label>
      </div>
      {scanNote && (
        <p
          role="status"
          className={`text-xs ${scanNote.error ? 'text-error' : dark ? 'text-green-400' : 'text-green-700'}`}
        >
          {scanNote.text}
        </p>
      )}

      <div
        className={`hidden md:grid grid-cols-[2fr_1.6fr_1.2fr_2fr_2rem] gap-2 text-xs font-semibold px-1 ${dark ? 'text-gray-300' : 'text-text-gray'}`}
      >
        <span>What was wasted</span>
        <span>How much</span>
        <span>Why</span>
        <span>Note</span>
        <span />
      </div>
      <ul className="flex flex-col gap-2">
        {rows.map((r, i) => {
          const m = byId.get(r.material);
          const packs = packsOf(m);
          const problem = problems[r.key];
          return (
            <li
              key={r.key}
              className={`grid grid-cols-1 md:grid-cols-[2fr_1.6fr_1.2fr_2fr_2rem] gap-2 items-start rounded-md p-2 md:p-1 border ${problem ? 'border-red-400' : dark ? 'border-gray-700' : 'border-gray-border md:border-transparent'}`}
            >
              <input
                list={listId}
                value={r.text}
                onChange={(e) => pickText(r.key, e.target.value)}
                placeholder={options ? 'Type to find a material' : 'Loading…'}
                disabled={!options}
                aria-label={`Row ${i + 1}: material`}
                className={field(dark)}
              />
              <span className="flex gap-1">
                <input
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  value={r.quantity}
                  onChange={(e) => update(r.key, { quantity: e.target.value })}
                  placeholder="0"
                  aria-label={`Row ${i + 1}: how much`}
                  className={`${field(dark)} min-w-0`}
                />
                {packs.length > 0 ? (
                  <select
                    value={r.per}
                    onChange={(e) => update(r.key, { per: e.target.value })}
                    aria-label={`Row ${i + 1}: in`}
                    className={`${field(dark)} w-auto max-w-[8rem]`}
                  >
                    <option value="">{m?.unit || 'units'}</option>
                    {packs.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name} ({p.quantity})
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="self-center text-sm whitespace-nowrap opacity-70 w-12 truncate">
                    {m?.unit}
                  </span>
                )}
              </span>
              <select
                value={r.reason}
                onChange={(e) => update(r.key, { reason: e.target.value })}
                aria-label={`Row ${i + 1}: why`}
                className={field(dark)}
              >
                <option value="">Choose a reason</option>
                {reasons.map((x) => (
                  <option key={x.value} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
              <input
                value={r.note}
                onChange={(e) => update(r.key, { note: e.target.value })}
                maxLength={500}
                placeholder={
                  r.reason === 'other'
                    ? 'What happened (needed)'
                    : 'Note (optional)'
                }
                aria-label={`Row ${i + 1}: note`}
                className={field(dark)}
              />
              <button
                type="button"
                onClick={() => removeRow(r.key)}
                aria-label={`Remove row ${i + 1}`}
                className="h-10 w-8 flex items-center justify-center opacity-60 hover:opacity-100 hover:text-error justify-self-end"
              >
                <FaTimes />
              </button>
              {problem && (
                <span className="md:col-span-5 text-xs text-error px-1">
                  {problem}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={addRow}
        disabled={rows.length >= 100}
        className={`self-start h-9 px-3 rounded-md border text-sm flex items-center gap-2 disabled:opacity-40 ${dark ? 'border-gray-600' : 'border-gray-border'}`}
      >
        <FaPlus /> Add a row
      </button>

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
          disabled={saving || !options || !branch || !count}
          className="h-10 px-5 rounded-md bg-brand-green text-white text-sm hover:bg-green-shadow1 disabled:opacity-50"
        >
          {saving
            ? 'Recording…'
            : count > 1
              ? `Record ${count} waste entries`
              : 'Record waste'}
        </button>
      </div>

      {camera && (
        <CameraScanner
          continuous
          title="Scan to add a row"
          status={scanNote?.text}
          onDetected={takeCode}
          onClose={() => {
            setCamera(false);
            scanRef.current?.focus();
          }}
        />
      )}
    </form>
  );
};

export default WasteEntryForm;
