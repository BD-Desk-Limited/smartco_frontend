'use client';
import React, { useEffect, useState } from 'react';
import { FaFileImport, FaFileUpload, FaHistory, FaTimes } from 'react-icons/fa';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import TemplateDownloadButton from '@/components/account/common/TemplateDownloadButton';
import {
  checkImportService,
  fetchImportHistoryService,
} from '@/services/bulkUpdateServices';
import { readBulkSheet } from '@/utilities/bulkUpdateSheets';
import { phoneFromExcel } from '@/utilities/verifyInput';

/*
  Import new records from a spreadsheet (customers, suppliers; the server: Backend_Smartco
  utilities/bulkImport.js):
    1. download the template (src/utilities/uploadTemplates.jsx) and fill it in
    2. upload it: every row is listed as Add, Skipped (already there, with why) or Fix (with why)
    3. add: all together, only when no row needs fixing
  Below: the last imports, who by and what they added.
  branches: [{ _id, name }] (customers): where the rows with no Branch go.
*/
const ACTIONS = {
  add: { label: 'Add', className: 'bg-green-100 text-green-800' },
  skip: { label: 'Skipped', className: 'bg-gray-100 text-gray-700' },
  error: { label: 'Fix', className: 'bg-red-100 text-red-800' },
};
const when = (d) =>
  new Date(d).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const s = (n) => (n === 1 ? '' : 's');

const History = ({ kind, noun, refresh }) => {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    let live = true;
    fetchImportHistoryService(kind).then((r) => {
      if (live) setList(r.data || []);
    });
    return () => {
      live = false;
    };
  }, [kind, refresh]);
  if (!list?.length) return null;
  return (
    <section className="flex flex-col gap-2 border-t border-gray-border pt-4">
      <h3 className="font-semibold flex items-center gap-2">
        <FaHistory className="text-text-gray" /> Recent imports
      </h3>
      <ul className="flex flex-col gap-1">
        {list.map((h) => (
          <li key={h.id} className="rounded-md border border-gray-border">
            <button
              type="button"
              onClick={() => setOpen(open === h.id ? null : h.id)}
              aria-expanded={open === h.id}
              className="w-full flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-left text-xs"
            >
              <span className="font-medium text-sm">{when(h.at)}</span>
              <span>{h.by || 'Someone'}</span>
              <span className="text-text-gray">
                {h.items} {noun}
                {s(h.items)} added
              </span>
              {h.file && (
                <span className="text-text-gray truncate">{h.file}</span>
              )}
              <span className="ml-auto text-brand-blue">
                {open === h.id ? 'Hide' : 'Show'}
              </span>
            </button>
            {open === h.id && (
              <p className="px-3 pb-2 text-xs max-h-40 overflow-y-auto">
                {h.changes.map((c) => c.name).join(', ')}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const BulkImport = ({
  kind,
  title,
  noun,
  branches = null,
  onClose,
  onSaved,
}) => {
  const [branch, setBranch] = useState(branches?.[0]?._id || '');
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [review, setReview] = useState(null); // { rows, counts, saved, input, file }
  const [show, setShow] = useState('needs');
  const [savedCount, setSavedCount] = useState(0);
  const Noun = noun[0].toUpperCase() + noun.slice(1);

  const check = async (input, file, apply = false) => {
    setBusy(apply ? 'save' : 'check');
    setMessage(null);
    const r = await checkImportService(kind, input, apply, file, branch);
    setBusy(null);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setReview({ ...r.data, input, file });
    setShow('needs');
    setMessage({ error: Boolean(r.data.counts.error), text: r.message });
    if (r.data.saved) {
      setSavedCount((n) => n + 1);
      onSaved?.();
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      // Excel turns +234... into a number: read phones back with their +
      const input = (await readBulkSheet(file)).map((r) =>
        'Phone' in r.cells
          ? {
              ...r,
              cells: { ...r.cells, Phone: phoneFromExcel(r.cells.Phone) },
            }
          : r
      );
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
  const rows = (review?.rows || []).filter((r) =>
    show === 'all'
      ? true
      : show === 'needs'
        ? r.action !== 'add'
        : r.action === show
  );

  return (
    <div className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-2">
      <div
        role="dialog"
        aria-label={title}
        className="bg-white text-text-black rounded-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto flex flex-col"
      >
        <div className="sticky top-0 bg-white z-10 flex items-center justify-between gap-2 px-4 py-3 border-b border-gray-border">
          <h2 className="font-semibold flex items-center gap-2">
            <FaFileImport className="text-brand-blue" /> {title}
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
              One row for each {noun}, up to 2000 in a file. The template has
              dropdowns and a &quot;How to fill&quot; tab. {Noun}s already in
              SmartCo are skipped, never changed.
            </p>
            <div className="self-start">
              <TemplateDownloadButton kind={kind} />
            </div>
          </section>

          <section className="flex flex-col gap-2 border-t border-gray-border pt-4">
            <h3 className="font-semibold">2. Upload it and check</h3>
            {branches && (
              <label className="flex flex-col gap-1 max-w-xs">
                <span>Branch for rows with no Branch</span>
                <select
                  value={branch}
                  onChange={(e) => {
                    setBranch(e.target.value);
                    setReview(null);
                    setMessage(null);
                  }}
                  className="h-9 rounded-md border border-gray-border px-2"
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="self-start h-9 px-4 rounded-md border border-gray-border flex items-center gap-2 cursor-pointer hover:bg-gray-shadow10">
              <FaFileUpload />
              {busy === 'check' ? 'Checking…' : 'Choose the filled-in file'}
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={upload}
                disabled={busy !== null || (branches && !branch)}
                className="sr-only"
              />
            </label>
            {review && (
              <p className="text-xs text-text-gray">
                {review.file}: {review.rows.length} row{s(review.rows.length)}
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
                <h3 className="font-semibold mr-2">3. Review and add</h3>
                {Object.entries(ACTIONS).map(([key, a]) =>
                  counts[key] ? (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setShow(show === key ? 'needs' : key)}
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
                  <option value="needs">Skipped and to fix</option>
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
                rows={rows}
                getRowKey={(r) => r.row}
                maxHeightClass="md:max-h-[40vh]"
                emptyMessage={
                  show === 'needs'
                    ? 'Every row will be added.'
                    : 'Nothing to show.'
                }
                columns={[
                  {
                    key: 'row',
                    header: 'Row',
                    mobile: 'subtitle',
                    cell: (r) => `Row ${r.row}`,
                  },
                  {
                    key: 'name',
                    header: Noun,
                    mobile: 'title',
                    cell: (r) => (
                      <span className="font-medium">{r.name || '—'}</span>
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
                    key: 'detail',
                    header: 'Why',
                    mobile: 'wide',
                    cell: (r) => (
                      <span
                        className={`text-xs ${r.action === 'error' ? 'text-error' : 'text-text-gray'}`}
                      >
                        {r.message || ''}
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
                        Fix these rows in the file and upload it again. Nothing
                        is added until every row is right.
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => check(review.input, review.file, true)}
                      disabled={
                        busy !== null || counts.error > 0 || !counts.add
                      }
                      className="h-9 px-4 rounded-md bg-brand-green text-white disabled:opacity-40"
                    >
                      {busy === 'save'
                        ? 'Adding…'
                        : counts.add
                          ? `Add ${counts.add} ${noun}${s(counts.add)}`
                          : 'Nothing to add'}
                    </button>
                  </>
                )}
              </div>
            </section>
          )}

          <History kind={kind} noun={noun} refresh={savedCount} />
        </div>
      </div>
    </div>
  );
};

export default BulkImport;
