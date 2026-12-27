'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FaDownload,
  FaFileUpload,
  FaHistory,
  FaTable,
  FaTimes,
} from 'react-icons/fa';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import {
  checkBulkUpdateService,
  fetchBulkHistoryService,
  fetchBulkSheetService,
} from '@/services/bulkUpdateServices';
import { downloadBulkSheet, readBulkSheet } from '@/utilities/bulkUpdateSheets';

/*
  Bulk update from a spreadsheet (materials, products; the server: Backend_Smartco
  utilities/bulkUpdate.js):
    1. choose: everything, some categories, or the items ticked (the ones ticked on the page come
       ticked), and download the sheet, filled in with what they are now
    2. upload it: each row is checked and listed as change / no change / conflict / error, with
       every field's old and new value
    3. save: all together, only when no row has an error or a conflict
  Below: the last bulk updates saved, who by and what they changed.
  items: [{ _id, name, category }] (what the page lists); selected: ids ticked on the page.
*/
const ACTIONS = {
  change: { label: 'Change', className: 'bg-blue-100 text-brand-blue' },
  same: { label: 'No change', className: 'bg-gray-100 text-gray-700' },
  conflict: { label: 'Conflict', className: 'bg-amber-100 text-amber-800' },
  error: { label: 'Error', className: 'bg-red-100 text-red-800' },
};
const when = (d) =>
  new Date(d).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const shown = (v) => (v === '' ? '(empty)' : v);
const categoryOf = (i) => i.category?.name || i.category || '';

const Checklist = ({ options, picked, onChange, noun }) => {
  const [search, setSearch] = useState('');
  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return options.filter((o) => !term || o.label.toLowerCase().includes(term));
  }, [options, search]);
  const toggle = (id) =>
    onChange(
      picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]
    );
  return (
    <div className="flex flex-col gap-2 rounded-md border border-gray-border p-2 bg-white max-w-md">
      <div className="flex items-center gap-2">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Find a ${noun}`}
          aria-label={`Find a ${noun}`}
          className="h-9 flex-1 rounded-md border border-gray-border px-2 text-sm"
        />
        <button
          type="button"
          onClick={() =>
            onChange([...new Set([...picked, ...list.map((o) => o.id)])])
          }
          className="text-xs text-brand-blue underline"
        >
          Tick all shown
        </button>
        <button
          type="button"
          onClick={() => onChange([])}
          className="text-xs text-text-gray underline"
        >
          Clear
        </button>
      </div>
      <div className="max-h-56 overflow-y-auto flex flex-col gap-1 text-sm">
        {list.length === 0 ? (
          <span className="text-text-gray">Nothing matches.</span>
        ) : (
          list.map((o) => (
            <label key={o.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={picked.includes(o.id)}
                onChange={() => toggle(o.id)}
              />
              <span>{o.label}</span>
              {o.hint && (
                <span className="text-xs text-text-gray">{o.hint}</span>
              )}
            </label>
          ))
        )}
      </div>
      <span className="text-xs text-text-gray">{picked.length} ticked</span>
    </div>
  );
};

const History = ({ kind, refresh }) => {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    let live = true;
    fetchBulkHistoryService(kind).then((r) => {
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
        <FaHistory className="text-text-gray" /> Recent bulk updates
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
                {h.items} item{h.items === 1 ? '' : 's'}, {h.changes.length}{' '}
                change
                {h.changes.length === 1 ? '' : 's'}
              </span>
              {h.file && (
                <span className="text-text-gray truncate">{h.file}</span>
              )}
              <span className="ml-auto text-brand-blue">
                {open === h.id ? 'Hide' : 'Show'}
              </span>
            </button>
            {open === h.id && (
              <ul className="px-3 pb-2 flex flex-col gap-0.5 text-xs max-h-56 overflow-y-auto">
                {h.changes.map((c, i) => (
                  <li key={i}>
                    <span className="font-medium">{c.name}</span> · {c.field}:{' '}
                    <span className="text-text-gray line-through">
                      {shown(c.before)}
                    </span>{' '}
                    → {shown(c.after)}
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const BulkUpdate = ({
  kind,
  title,
  noun,
  items = [],
  selected = [],
  onClose,
  onSaved,
}) => {
  const [which, setWhich] = useState(selected.length ? 'chosen' : 'all');
  const [cats, setCats] = useState([]);
  const [picked, setPicked] = useState(selected);
  const [busy, setBusy] = useState(null);
  const [message, setMessage] = useState(null);
  const [review, setReview] = useState(null); // { rows, counts, saved, input, file }
  const [show, setShow] = useState('needs');
  const [savedCount, setSavedCount] = useState(0);

  const categories = useMemo(() => {
    const counts = new Map();
    items.forEach((i) => {
      const c = categoryOf(i) || 'No category';
      counts.set(c, (counts.get(c) || 0) + 1);
    });
    return [...counts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([c, n]) => ({ id: c, label: c, hint: `${n}` }));
  }, [items]);
  const options = useMemo(
    () =>
      [...items]
        .sort((a, b) => String(a.name).localeCompare(String(b.name)))
        .map((i) => ({ id: i._id, label: i.name, hint: categoryOf(i) })),
    [items]
  );
  const ids =
    which === 'all'
      ? items.map((i) => i._id)
      : which === 'categories'
        ? items
            .filter((i) => cats.includes(categoryOf(i) || 'No category'))
            .map((i) => i._id)
        : picked;

  const download = async () => {
    setBusy('download');
    setMessage(null);
    const r = await fetchBulkSheetService(kind, ids);
    if (r.error) {
      setBusy(null);
      setMessage({ error: true, text: r.error });
      return;
    }
    try {
      await downloadBulkSheet(r.data);
      setMessage({
        error: false,
        text: `Downloaded with ${r.data.rows.length} ${noun}${r.data.rows.length === 1 ? '' : 's'}. Change what you need, then upload it below.`,
      });
    } catch {
      setMessage({
        error: true,
        text: 'The sheet could not be made. Please try again.',
      });
    }
    setBusy(null);
  };

  const check = async (input, file, apply = false) => {
    setBusy(apply ? 'save' : 'check');
    setMessage(null);
    const r = await checkBulkUpdateService(kind, input, apply, file);
    setBusy(null);
    if (r.error) {
      setMessage({ error: true, text: r.error });
      return;
    }
    setReview({ ...r.data, input, file });
    setShow('needs');
    setMessage({
      error: Boolean(r.data.counts.error || r.data.counts.conflict),
      text: r.message,
    });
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
      const input = await readBulkSheet(file);
      if (!input.length) {
        setMessage({ error: true, text: 'The sheet has no rows.' });
        return;
      }
      await check(input, file.name);
    } catch {
      setMessage({
        error: true,
        text: 'Could not read that file. Upload the sheet as an Excel file.',
      });
    }
  };

  const counts = review?.counts;
  const changes = (review?.rows || []).filter((r) => r.action === 'change');
  const fields = changes.reduce((n, r) => n + r.changes.length, 0);
  const rows = (review?.rows || []).filter((r) =>
    show === 'all'
      ? true
      : show === 'needs'
        ? r.action !== 'same'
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
            <FaTable className="text-brand-blue" /> {title}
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
            <h3 className="font-semibold">
              1. Choose what to change, and download the sheet
            </h3>
            <p className="text-xs text-text-gray">
              The sheet is filled in with what they are now. Change what you
              need and leave the rest: only what you change is saved.
            </p>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={which === 'all'}
                  onChange={() => setWhich('all')}
                />
                All {noun}s ({items.length})
              </label>
              {categories.length > 1 && (
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={which === 'categories'}
                    onChange={() => setWhich('categories')}
                  />
                  Some categories
                </label>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  checked={which === 'chosen'}
                  onChange={() => setWhich('chosen')}
                />
                {noun[0].toUpperCase() + noun.slice(1)}s I choose
              </label>
            </div>
            {which === 'categories' && (
              <Checklist
                options={categories}
                picked={cats}
                onChange={setCats}
                noun="category"
              />
            )}
            {which === 'chosen' && (
              <Checklist
                options={options}
                picked={picked}
                onChange={setPicked}
                noun={noun}
              />
            )}
            <button
              type="button"
              onClick={download}
              disabled={busy !== null || !ids.length}
              className="self-start h-9 px-4 rounded-md bg-brand-blue text-white flex items-center gap-2 disabled:opacity-40"
            >
              <FaDownload />
              {busy === 'download'
                ? 'Making the sheet…'
                : `Download the sheet (${ids.length} ${noun}${ids.length === 1 ? '' : 's'})`}
            </button>
          </section>

          <section className="flex flex-col gap-2 border-t border-gray-border pt-4">
            <h3 className="font-semibold">2. Upload it and check</h3>
            <label className="self-start h-9 px-4 rounded-md border border-gray-border flex items-center gap-2 cursor-pointer hover:bg-gray-shadow10">
              <FaFileUpload />
              {busy === 'check' ? 'Checking…' : 'Choose the changed file'}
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
                  <option value="needs">Changes and problems</option>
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
                emptyMessage="Nothing to show."
                columns={[
                  {
                    key: 'row',
                    header: 'Row',
                    mobile: 'subtitle',
                    cell: (r) => `Row ${r.row}`,
                  },
                  {
                    key: 'name',
                    header: noun[0].toUpperCase() + noun.slice(1),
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
                    header: 'What changes, or why not',
                    mobile: 'wide',
                    cell: (r) =>
                      r.action === 'change' ? (
                        <ul className="text-xs flex flex-col gap-0.5">
                          {r.changes.map((c) => (
                            <li key={c.field}>
                              <span className="font-medium">{c.field}:</span>{' '}
                              <span className="text-text-gray line-through">
                                {shown(c.before)}
                              </span>{' '}
                              → {shown(c.after)}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span
                          className={`text-xs ${r.action === 'same' ? 'text-text-gray' : r.action === 'conflict' ? 'text-amber-800' : 'text-error'}`}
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
                    {(counts.error > 0 || counts.conflict > 0) && (
                      <span className="text-xs text-error">
                        Fix the rows above in the file and upload it again.
                        Nothing is saved until every row is right.
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => check(review.input, review.file, true)}
                      disabled={
                        busy !== null ||
                        counts.error > 0 ||
                        counts.conflict > 0 ||
                        !changes.length
                      }
                      className="h-9 px-4 rounded-md bg-brand-green text-white disabled:opacity-40"
                    >
                      {busy === 'save'
                        ? 'Saving…'
                        : changes.length
                          ? `Save ${fields} change${fields === 1 ? '' : 's'} to ${changes.length} ${noun}${changes.length === 1 ? '' : 's'}`
                          : 'Nothing to save'}
                    </button>
                  </>
                )}
              </div>
            </section>
          )}

          <History kind={kind} refresh={savedCount} />
        </div>
      </div>
    </div>
  );
};

export default BulkUpdate;
