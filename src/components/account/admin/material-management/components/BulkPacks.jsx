'use client';
import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { FaBoxOpen, FaDownload, FaFileUpload, FaTimes } from 'react-icons/fa';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { MaterialChecklist } from '@/components/account/admin/reports/components/inventory-reports/stock-reconciliation/CountLists';
import {
  bulkPacksService,
  fetchPackBranchesService,
  fetchPackSheetService,
} from '@/services/stockSetupServices';

/*
  Bulk pack sizes (e.g. "Box of 120") for many materials at once, from a spreadsheet:
    1. choose the materials (all, or picked: the ones ticked on the page first) and the branches
       for their packs, and download the template: a row per pack they have (filled in, to change
       or archive), and a blank row for each material with none (to add one; copy a row to add
       more). The branches chosen fill the Branches column of the new-pack rows (and of the
       existing packs too, if asked; only those the user may change)
    2. upload it: every row is checked (server: bulkPacks) and listed as add / change / archive /
       no change / skipped / error, with why
    3. save: all together, only when no row has an error
  Admins (Materials Management) set packs for every branch or some; branch managers for their own
  branches (a pack set by an admin shows read-only).
*/
const COLUMNS = {
  materialId: 'Material ID (keep)',
  material: 'Material',
  unit: 'Unit',
  packId: 'Pack ID (keep; blank for a new pack)',
  name: 'Pack name',
  quantity: 'Quantity (in the unit)',
  barcode: 'Barcode',
  branches: 'Branches (comma-separated)',
  archive: 'Archive (yes to remove)',
  note: 'Note',
};
const ACTIONS = {
  add: { label: 'Add', className: 'bg-green-100 text-green-800' },
  change: { label: 'Change', className: 'bg-blue-100 text-brand-blue' },
  archive: { label: 'Archive', className: 'bg-amber-100 text-amber-800' },
  same: { label: 'No change', className: 'bg-gray-100 text-gray-700' },
  skip: { label: 'Skipped', className: 'bg-gray-100 text-gray-700' },
  error: { label: 'Error', className: 'bg-red-100 text-red-800' },
};

// the template workbook: the rows, and a sheet saying how to fill it in
const makeWorkbook = ({ rows, branches, allBranchesAllowed }) => {
  const sheet = XLSX.utils.json_to_sheet(
    rows.map((r) => ({
      [COLUMNS.materialId]: r.materialId,
      [COLUMNS.material]: r.material,
      [COLUMNS.unit]: r.unit,
      [COLUMNS.packId]: r.packId,
      [COLUMNS.name]: r.name,
      [COLUMNS.quantity]: r.quantity === '' ? '' : r.quantity,
      [COLUMNS.barcode]: r.barcode ? String(r.barcode) : '',
      [COLUMNS.branches]: r.branches,
      [COLUMNS.archive]: '',
      [COLUMNS.note]: r.editable
        ? ''
        : 'Read-only: set by an admin or used at other branches',
    })),
    { header: Object.values(COLUMNS) }
  );
  // the ids are kept but out of the way; barcodes stay text (leading zeros)
  sheet['!cols'] = [
    { wch: 26, hidden: true },
    { wch: 28 },
    { wch: 8 },
    { wch: 26, hidden: true },
    { wch: 20 },
    { wch: 12 },
    { wch: 18 },
    { wch: 28 },
    { wch: 12 },
    { wch: 40 },
  ];
  const range = XLSX.utils.decode_range(sheet['!ref']);
  for (let r = 1; r <= range.e.r; r += 1) {
    const cell = sheet[XLSX.utils.encode_cell({ r, c: 6 })];
    if (cell) {
      cell.t = 's';
      cell.z = '@';
    }
  }
  const help = XLSX.utils.aoa_to_sheet([
    ['Pack sizes: how to fill in'],
    [''],
    ['Each row is one pack size of a material, e.g. "Box of 120".'],
    ['To change a pack: edit its row. To remove it: write yes under Archive.'],
    [
      'To add one: fill in a blank row, or copy a material’s row and clear the Pack ID.',
    ],
    ['Quantity: how much of the material is in one pack, in its unit.'],
    ['Barcode: the pack’s own barcode, if it has one (optional).'],
    [
      allBranchesAllowed
        ? 'Branches: leave blank for every branch, or name them, separated by commas.'
        : 'Branches: name the branches it is used at, separated by commas (your own branches).',
    ],
    ['Keep the hidden Material ID and Pack ID columns as they are.'],
    [''],
    ['Branches you can use:'],
    ...branches.map((b) => [b]),
  ]);
  help['!cols'] = [{ wch: 90 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Pack sizes');
  XLSX.utils.book_append_sheet(book, help, 'How to');
  return book;
};

// the uploaded sheet's rows, by their column titles (the Note column is not read)
const readRows = async (file) => {
  const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = book.Sheets['Pack sizes'] || book.Sheets[book.SheetNames[0]];
  const json = XLSX.utils.sheet_to_json(sheet, { defval: '', raw: false });
  return json.map((r, i) => ({
    row: i + 2,
    materialId: String(r[COLUMNS.materialId] || '').trim(),
    packId: String(r[COLUMNS.packId] || '').trim(),
    name: r[COLUMNS.name],
    quantity: String(r[COLUMNS.quantity] ?? '').replace(/,/g, ''),
    barcode: r[COLUMNS.barcode],
    branches: r[COLUMNS.branches],
    archive: r[COLUMNS.archive],
  }));
};

const BulkPacks = ({ materials = [], selected = [], onClose }) => {
  const [which, setWhich] = useState(selected.length ? 'chosen' : 'all');
  const [picked, setPicked] = useState(selected);
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [review, setReview] = useState(null); // { rows, counts, saved, input, file }
  const [show, setShow] = useState('needs');
  // the branches for the packs: { names, allAllowed } (admins may choose every branch)
  const [branchInfo, setBranchInfo] = useState(null);
  const [everyBranch, setEveryBranch] = useState(true);
  const [branchPick, setBranchPick] = useState(null); // null: not chosen yet (all of them)
  const [toExisting, setToExisting] = useState(false);

  useEffect(() => {
    let live = true;
    fetchPackBranchesService().then((r) => {
      if (live && r.data) {
        setBranchInfo({
          names: r.data.branches || [],
          allAllowed: Boolean(r.data.allBranchesAllowed),
        });
      }
    });
    return () => {
      live = false;
    };
  }, []);
  const chosenBranches = branchPick ?? branchInfo?.names ?? [];
  const allBranches = Boolean(branchInfo?.allAllowed && everyBranch);
  const branchText = allBranches ? '' : chosenBranches.join(', ');
  const branchesOk = allBranches || chosenBranches.length > 0;
  const toggleBranch = (name) =>
    setBranchPick(
      chosenBranches.includes(name)
        ? chosenBranches.filter((n) => n !== name)
        : [...chosenBranches, name]
    );

  const categories = useMemo(
    () =>
      [
        ...new Set(materials.map((m) => m.category?.name).filter(Boolean)),
      ].sort(),
    [materials]
  );
  const choices = useMemo(
    () =>
      materials
        .filter((m) => !category || m.category?.name === category)
        .map((m) => ({ _id: m._id, name: m.name })),
    [materials, category]
  );

  const download = async () => {
    setBusy('download');
    setMessage(null);
    const r = await fetchPackSheetService(which === 'all' ? [] : picked);
    setBusy(null);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    if (!r.data.rows.length) {
      setMessage({ error: true, text: 'No materials to put in the sheet.' });
      return;
    }
    // the branches chosen: on every new-pack row, and on the existing ones if asked
    const rows = r.data.rows.map((row) =>
      !row.packId || (toExisting && row.editable)
        ? { ...row, branches: branchText }
        : row
    );
    XLSX.writeFile(
      makeWorkbook({ ...r.data, rows }),
      `pack-sizes_${new Date().toISOString().slice(0, 10)}.xlsx`
    );
    setMessage({
      error: false,
      text: `Template downloaded with ${r.data.rows.length} row${r.data.rows.length === 1 ? '' : 's'}. Fill it in, then upload it below.`,
    });
  };

  const check = async (input, file, apply = false) => {
    setBusy(apply ? 'save' : 'check');
    setMessage(null);
    const r = await bulkPacksService(input, apply);
    setBusy(null);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setReview({ ...r.data, input, file });
    setShow(r.data.counts.error ? 'needs' : 'all');
    setMessage({
      error: Boolean(r.data.counts.error),
      text: r.message,
    });
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const input = await readRows(file);
      if (!input.length) {
        setMessage({ error: true, text: 'The sheet has no rows.' });
        return;
      }
      await check(input, file.name);
    } catch {
      setMessage({
        error: true,
        text: 'Could not read that file. Upload the template as an Excel file.',
      });
    }
  };

  const counts = review?.counts;
  const changes = counts ? counts.add + counts.change + counts.archive : 0;
  const shown = (review?.rows || []).filter((r) =>
    show === 'all'
      ? true
      : show === 'needs'
        ? ['error', 'add', 'change', 'archive'].includes(r.action)
        : r.action === show
  );

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-2">
      <div
        role="dialog"
        aria-label="Bulk pack sizes"
        className="bg-white text-text-black rounded-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto flex flex-col"
      >
        <div className="sticky top-0 bg-white z-10 flex items-center justify-between gap-2 px-4 py-3 border-b border-gray-border">
          <h2 className="font-semibold flex items-center gap-2">
            <FaBoxOpen className="text-brand-blue" /> Bulk pack sizes
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 text-text-gray hover:text-text-black"
          >
            <FaTimes />
          </button>
        </div>

        <div className="p-4 flex flex-col gap-5 text-sm">
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold">1. Download the template</h3>
            <p className="text-xs text-text-gray">
              A row for each pack the materials have (change or archive it), and
              a blank row for each material with none (add one; copy a row to
              add more).
            </p>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={which === 'all'}
                  onChange={() => setWhich('all')}
                />
                All materials ({materials.length})
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={which === 'chosen'}
                  onChange={() => setWhich('chosen')}
                />
                Materials I choose
              </label>
            </div>
            {which === 'chosen' && (
              <div className="flex flex-col gap-2 max-w-md">
                {categories.length > 1 && (
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    aria-label="Category"
                    className="h-9 rounded-md border border-gray-border px-2"
                  >
                    <option value="">All categories</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
                <MaterialChecklist
                  materials={choices}
                  picked={picked}
                  onChange={setPicked}
                />
              </div>
            )}
            {branchInfo && (
              <fieldset className="flex flex-col gap-2 rounded-md border border-gray-border p-3">
                <legend className="px-1 font-medium">
                  Branches for the packs
                </legend>
                {branchInfo.allAllowed && (
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={everyBranch}
                        onChange={() => setEveryBranch(true)}
                      />
                      Every branch
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={!everyBranch}
                        onChange={() => setEveryBranch(false)}
                      />
                      Some branches
                    </label>
                  </div>
                )}
                {!allBranches && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {branchInfo.names.map((name) => (
                      <label key={name} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={chosenBranches.includes(name)}
                          onChange={() => toggleBranch(name)}
                        />
                        {name}
                      </label>
                    ))}
                  </div>
                )}
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={toExisting}
                    onChange={(e) => setToExisting(e.target.checked)}
                  />
                  Also set them on the packs the materials already have
                </label>
                <span className="text-xs text-text-gray">
                  Filled into the Branches column of the new-pack rows
                  {toExisting ? ' and of the existing packs' : ''}. You can
                  still change any row in the sheet.
                </span>
              </fieldset>
            )}
            <button
              type="button"
              onClick={download}
              disabled={
                busy !== null ||
                (which === 'chosen' && !picked.length) ||
                !branchesOk
              }
              className="self-start h-9 px-4 rounded-md bg-brand-blue text-white flex items-center gap-2 disabled:opacity-40"
            >
              <FaDownload />
              {busy === 'download' ? 'Preparing…' : 'Download template'}
            </button>
          </section>

          <section className="flex flex-col gap-2 border-t border-gray-border pt-4">
            <h3 className="font-semibold">2. Upload it and check</h3>
            <label className="self-start h-9 px-4 rounded-md border border-gray-border flex items-center gap-2 cursor-pointer hover:bg-gray-shadow10">
              <FaFileUpload />
              {busy === 'check' ? 'Checking…' : 'Choose the filled-in file'}
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={upload}
                disabled={busy !== null}
                className="sr-only"
              />
            </label>
            {review && (
              <p className="text-xs text-text-gray">
                {review.file}: {review.rows.length} row
                {review.rows.length === 1 ? '' : 's'}
              </p>
            )}
          </section>

          {message && (
            <p
              role="status"
              className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
            >
              {message.text}
            </p>
          )}

          {review && (
            <section className="flex flex-col gap-3 border-t border-gray-border pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold mr-2">3. Review and save</h3>
                {Object.entries(ACTIONS).map(([key, a]) =>
                  counts[key] ? (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setShow(show === key ? 'all' : key)}
                      aria-pressed={show === key}
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${a.className} ${show === key ? 'ring-2 ring-brand-blue' : ''}`}
                    >
                      {a.label} {counts[key]}
                    </button>
                  ) : null
                )}
                <select
                  value={show}
                  onChange={(e) => setShow(e.target.value)}
                  aria-label="Show"
                  className="ml-auto h-8 rounded-md border border-gray-border px-2 text-xs"
                >
                  <option value="needs">Changes and errors</option>
                  <option value="all">All rows</option>
                  {Object.entries(ACTIONS).map(([key, a]) => (
                    <option key={key} value={key}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <ResponsiveTable
                align="left"
                dense
                rows={shown}
                getRowKey={(r) => r.row}
                maxHeightClass="md:max-h-[40vh]"
                emptyMessage="Nothing to show."
                columns={[
                  {
                    key: 'row',
                    header: 'Row',
                    mobile: 'subtitle',
                    cell: (r) => `Row ${r.row}`,
                  },
                  {
                    key: 'what',
                    header: 'Material · pack',
                    mobile: 'title',
                    cell: (r) => (
                      <span className="font-medium">
                        {r.material || '—'}
                        {r.name ? ` · ${r.name}` : ''}
                      </span>
                    ),
                  },
                  {
                    key: 'action',
                    header: 'What happens',
                    mobile: 'badge',
                    cell: (r) => (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${ACTIONS[r.action]?.className || ''}`}
                      >
                        {ACTIONS[r.action]?.label || r.action}
                      </span>
                    ),
                  },
                  {
                    key: 'message',
                    header: 'Why',
                    mobile: 'wide',
                    cell: (r) => (
                      <span
                        className={`text-xs ${r.action === 'error' ? 'text-error' : 'text-text-gray'}`}
                      >
                        {r.message}
                      </span>
                    ),
                  },
                ]}
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                {review.saved ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-9 px-4 rounded-md bg-brand-green text-white"
                  >
                    Done
                  </button>
                ) : (
                  <>
                    {counts.error > 0 && (
                      <span className="text-xs text-error">
                        Fix the rows with errors in the file and upload it
                        again. Nothing is saved until every row is right.
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => check(review.input, review.file, true)}
                      disabled={busy !== null || counts.error > 0 || !changes}
                      className="h-9 px-4 rounded-md bg-brand-green text-white disabled:opacity-40"
                    >
                      {busy === 'save'
                        ? 'Saving…'
                        : changes
                          ? `Save ${changes} change${changes === 1 ? '' : 's'}`
                          : 'Nothing to save'}
                    </button>
                  </>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default BulkPacks;
