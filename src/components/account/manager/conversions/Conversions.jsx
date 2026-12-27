'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FaBlender,
  FaChevronDown,
  FaChevronUp,
  FaExclamationTriangle,
  FaPlus,
  FaTrash,
} from 'react-icons/fa';
import Link from 'next/link';
import { useAuth } from '@/contexts/authContext';
import { MANAGER_BASE_PATH } from '../shell/MANAGER_MENU';
import { formatShelfLife } from '@/utilities/shelfLife';
import Spinner from '@/components/account/common/Spinner';
import DayFilter, { todayRange } from '@/components/account/common/DayFilter';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import {
  fetchConversionRecipeService,
  fetchConversionsService,
  fetchPreparedMaterialsService,
  recordConversionsService,
} from '@/services/conversionServices';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  Manager > Conversions: record what was made at a branch ("made 10 kg of dough"), several items in
  one table. Each row is one item made and how much; it opens to its ingredients: the recipe for
  that amount, which can be changed to what was really used. Its ingredients come off their stock,
  and a batch of the prepared material is added, expiring after its shelf life (can be changed).
  Sales then take the prepared material from that stock.
  Per ingredient: the TOTAL used, waste included (what comes off stock), then how much of it was
  wasted or bad, so a yield difference can be told apart from waste (Waste and Losses report).
  One submit records every row; if any row is wrong, nothing is recorded and the row says why.
  Below: the conversions recorded at the manager's branches, by day (today at first).
  station: { branch: { _id, name } }: at a production station (sales point, production staff): the
  branch is fixed, what they record waits for a manager's approval, and their own entries show.
*/
const MAX_ROWS = 50;
const fmt = (n) =>
  Number(n || 0).toLocaleString('en', { maximumFractionDigits: 3 });
// '12 Jun 2026, 14:30'
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
// a date -> 'YYYY-MM-DDTHH:mm' in local time (a datetime-local input's value)
const localDateTime = (value) => {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const field =
  'h-10 w-full rounded-md border border-gray-border px-3 text-sm text-text-black bg-white';

let lastRowId = 0;
// one item made. used / wasted / expiry: changed from the recipe, for editsKey's recipe only
const newRow = () => ({
  id: ++lastRowId,
  material: '',
  quantity: '',
  open: true,
  editsKey: null,
  used: {},
  wasted: {},
  expiry: null,
  note: '',
  wasteNote: '',
});
const NO_EDITS = { used: {}, wasted: {}, expiry: null };
const usedOf = (input, edits) =>
  edits.used[input.material._id] ?? String(input.recipeQuantity);
const wastedOf = (input, edits) => edits.wasted[input.material._id] ?? '';
const isBlank = (row) => !row.material && !String(row.quantity).trim();

// one row of the table: the item made and how much; opens to its ingredients, expiry and notes
const MadeRow = ({
  row,
  number,
  prepared,
  recipe,
  edits,
  short,
  error,
  canRemove,
  onChange,
  onEdit,
  onRemove,
}) => {
  const chosen = (prepared || []).find((p) => p._id === row.material);
  const data = recipe?.data;
  const inputs = data?.inputs || [];
  const anyWaste = inputs.some((i) => Number(wastedOf(i, edits)) > 0);
  const expiry = edits.expiry ?? localDateTime(data?.expiryDate);
  const changed = inputs.some(
    (i) => Number(usedOf(i, edits)) !== i.recipeQuantity
  );
  const lowHere = inputs.some((i) => short.has(i.material._id));

  return (
    <div
      className={`rounded-lg border ${error ? 'border-error' : 'border-gray-border'} p-3 flex flex-col gap-3`}
    >
      <div className="grid grid-cols-[1fr_auto] md:grid-cols-[2fr_1.2fr_2fr_auto] gap-2 items-center">
        <label className="flex flex-col gap-1 text-sm col-span-2 md:col-span-1">
          <span className="md:sr-only text-text-gray">
            {number}. What was made
          </span>
          <select
            value={row.material}
            onChange={(e) => onChange({ material: e.target.value })}
            className={field}
            disabled={!prepared}
            aria-label={`Row ${number}: what was made`}
          >
            <option value="">
              {prepared
                ? prepared.length
                  ? 'Choose a prepared material'
                  : 'No prepared materials yet'
                : 'Loading…'}
            </option>
            {(prepared || []).map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="md:sr-only text-text-gray">How much was made</span>
          <span className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={row.quantity}
              onChange={(e) => onChange({ quantity: e.target.value })}
              placeholder="0"
              aria-label={`Row ${number}: how much was made`}
              className={field}
            />
            <span className="text-text-gray whitespace-nowrap text-sm">
              {chosen?.unit}
            </span>
          </span>
        </label>
        <div className="hidden md:block text-xs text-text-gray">
          {data ? (
            <span className={lowHere ? 'text-error font-semibold' : ''}>
              {inputs.length} ingredient{inputs.length === 1 ? '' : 's'}
              {changed ? ', changed from the recipe' : ', as the recipe'}
              {anyWaste ? ', some wasted' : ''}
              {lowHere && (
                <>
                  {' '}
                  <FaExclamationTriangle
                    className="inline"
                    aria-label="Not enough in stock"
                  />{' '}
                  not enough in stock
                </>
              )}
            </span>
          ) : recipe?.error ? (
            <span className="text-error">{recipe.error}</span>
          ) : row.material && Number(row.quantity) > 0 ? (
            'Loading the recipe…'
          ) : (
            'Choose what was made and how much.'
          )}
        </div>
        <div className="flex items-center gap-1 justify-end">
          <button
            type="button"
            onClick={() => onChange({ open: !row.open })}
            disabled={!data}
            className="h-9 px-2 rounded-md text-sm text-brand-blue hover:bg-gray-100 disabled:opacity-40 flex items-center gap-1"
            aria-expanded={row.open}
          >
            Ingredients {row.open ? <FaChevronUp /> : <FaChevronDown />}
          </button>
          {canRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="h-9 w-9 rounded-md text-text-gray hover:text-error hover:bg-gray-100 flex items-center justify-center"
              aria-label={`Remove row ${number}`}
            >
              <FaTrash />
            </button>
          )}
        </div>
      </div>

      {/* on small screens the summary sits under the inputs */}
      {recipe?.error && (
        <p className="md:hidden text-sm text-error">{recipe.error}</p>
      )}
      {error && <p className="text-sm text-error">{error}</p>}

      {data && row.open && (
        <div className="flex flex-col gap-3 border-t border-gray-border pt-3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[28rem]">
              <thead>
                <tr className="text-left text-text-gray border-b border-gray-border">
                  <th className="py-2 pr-3 font-medium">Ingredient</th>
                  <th className="py-2 pr-3 font-medium text-right">Recipe</th>
                  <th className="py-2 pr-3 font-medium">
                    Total used (incl. waste)
                  </th>
                  <th className="py-2 pr-3 font-medium">
                    Of which wasted / bad
                  </th>
                  <th className="py-2 font-medium text-right">In stock</th>
                </tr>
              </thead>
              <tbody>
                {inputs.map((i) => {
                  const id = i.material._id;
                  const low = short.has(id);
                  return (
                    <tr
                      key={id}
                      className="border-b border-gray-border last:border-0"
                    >
                      <td className="py-2 pr-3">
                        {i.material.name}
                        {i.material.isGroup && (
                          <span className="ml-1 text-[11px] text-text-gray">
                            (prepared)
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-right text-text-gray whitespace-nowrap">
                        {fmt(i.recipeQuantity)} {i.material.unit}
                      </td>
                      <td className="py-2 pr-3">
                        <span className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            value={usedOf(i, edits)}
                            onChange={(e) =>
                              onEdit({
                                used: { ...edits.used, [id]: e.target.value },
                              })
                            }
                            aria-label={`${i.material.name}: total used, waste included`}
                            className="h-9 w-28 rounded-md border border-gray-border px-2"
                          />
                          <span className="text-text-gray">
                            {i.material.unit}
                          </span>
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <span className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            inputMode="decimal"
                            value={wastedOf(i, edits)}
                            onChange={(e) =>
                              onEdit({
                                wasted: {
                                  ...edits.wasted,
                                  [id]: e.target.value,
                                },
                              })
                            }
                            placeholder="0"
                            aria-label={`${i.material.name}: of the total, wasted or bad`}
                            className={`h-9 w-24 rounded-md border px-2 ${
                              Number(wastedOf(i, edits)) >
                              Number(usedOf(i, edits))
                                ? 'border-error'
                                : 'border-gray-border'
                            }`}
                          />
                          <span className="text-text-gray">
                            {i.material.unit}
                          </span>
                        </span>
                      </td>
                      <td
                        className={`py-2 text-right whitespace-nowrap ${low ? 'text-error font-semibold' : ''}`}
                      >
                        {fmt(i.inStock)} {i.material.unit}
                        {low && (
                          <FaExclamationTriangle
                            className="inline ml-1"
                            aria-label="Not enough in stock for everything in this table"
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <label className="flex flex-col gap-1 text-sm">
              Expires on
              <input
                type="datetime-local"
                value={expiry}
                onChange={(e) => onEdit({ expiry: e.target.value })}
                className={field}
              />
              <span className="text-[11px] text-text-gray">
                {data.material.shelfLifeMinutes
                  ? `From its shelf life of ${formatShelfLife(data.material.shelfLifeMinutes)}.`
                  : 'No shelf life set for it; leave empty if it does not expire.'}
              </span>
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              Note (optional)
              <input
                value={row.note}
                onChange={(e) => onChange({ note: e.target.value })}
                maxLength={500}
                placeholder="e.g. morning batch"
                className={field}
              />
            </label>
            {anyWaste && (
              <label className="flex flex-col gap-1 text-sm md:col-span-3">
                What happened to the wasted material? (optional)
                <input
                  value={row.wasteNote}
                  onChange={(e) => onChange({ wasteNote: e.target.value })}
                  maxLength={500}
                  placeholder="e.g. flour was damp, 2 kg thrown away"
                  className={field}
                />
              </label>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const Conversions = ({ station = null }) => {
  const [askConfirm, confirmModal] = useConfirm();
  const { user } = useAuth();
  const stationBranch = station?.branch;
  const branches = useMemo(
    () =>
      stationBranch
        ? [{ _id: String(stationBranch._id), name: stationBranch.name }]
        : (user?.branchDetails || []).map((b) => ({
            _id: String(b._id),
            name: b.name,
          })),
    [user, stationBranch]
  );

  const [prepared, setPrepared] = useState(null);
  const [listVersion, setListVersion] = useState(0);
  const [history, setHistory] = useState({ version: -1, rows: [] });
  // what was recorded, by day (today at first), so the list does not grow without end
  const [range, setRange] = useState(todayRange);
  const [chosenBranch, setChosenBranch] = useState('');
  const branch = chosenBranch || branches[0]?._id || '';
  const [rows, setRows] = useState(() => [newRow()]);
  // each row's problem, by row id (from the checks here or the server)
  const [rowErrors, setRowErrors] = useState({});
  // recipes by 'branch|material|quantity': { data, error }
  const [recipes, setRecipes] = useState({});
  const asked = useRef(new Set());
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const keyOf = (row) =>
    branch && row.material && Number(row.quantity) > 0
      ? `${branch}|${row.material}|${Number(row.quantity)}`
      : null;
  const editsOf = (row) =>
    row.editsKey && row.editsKey === keyOf(row) ? row : NO_EDITS;
  const recipeOf = (row) => recipes[keyOf(row)] || null;

  useEffect(() => {
    let live = true;
    fetchPreparedMaterialsService().then((response) => {
      if (live) setPrepared(response.data || []);
    });
    return () => {
      live = false;
    };
  }, []);

  const historyKey = `${listVersion}_${range.from}_${range.to}`;
  useEffect(() => {
    let live = true;
    fetchConversionsService({
      from: range.from,
      to: range.to,
      limit: 100,
    }).then((response) => {
      if (live) setHistory({ version: historyKey, rows: response.data || [] });
    });
    return () => {
      live = false;
    };
  }, [historyKey, range.from, range.to]);

  // fetch the recipes the rows need, once typing settles
  const neededKeys = [
    ...new Set(
      rows
        .map((row) =>
          branch && row.material && Number(row.quantity) > 0
            ? `${branch}|${row.material}|${Number(row.quantity)}`
            : null
        )
        .filter(Boolean)
    ),
  ]
    .sort()
    .join(',');
  useEffect(() => {
    const missing = neededKeys
      ? neededKeys.split(',').filter((k) => !asked.current.has(k))
      : [];
    if (!missing.length) return undefined;
    const timer = setTimeout(() => {
      missing.forEach((key) => {
        asked.current.add(key);
        const [b, m, q] = key.split('|');
        fetchConversionRecipeService({
          branch: b,
          material: m,
          quantity: q,
        }).then((response) => {
          // a failed fetch is asked again next time the row changes
          if (response.error) asked.current.delete(key);
          setRecipes((all) => ({
            ...all,
            [key]: {
              data: response.data || null,
              error: response.error || null,
            },
          }));
        });
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [neededKeys]);

  // ingredients the whole table uses more of than the branch has
  const totals = new Map();
  for (const row of rows) {
    const data = recipeOf(row)?.data;
    if (!data) continue;
    const edits = editsOf(row);
    for (const i of data.inputs) {
      const id = i.material._id;
      const t = totals.get(id) || {
        name: i.material.name,
        used: 0,
        inStock: i.inStock,
      };
      t.used += Number(usedOf(i, edits)) || 0;
      totals.set(id, t);
    }
  }
  const shortList = [...totals.entries()].filter(
    ([, t]) => t.used > Math.max(t.inStock, 0)
  );
  const short = new Set(shortList.map(([id]) => id));

  const clearError = (id) =>
    setRowErrors((all) => {
      if (!all[id]) return all;
      const next = { ...all };
      delete next[id];
      return next;
    });
  const updateRow = (id, patch) => {
    setRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    clearError(id);
  };
  // a change to the recipe's amounts or expiry, for the row's current recipe
  const editRow = (row, patch) => {
    const edits = editsOf(row);
    updateRow(row.id, {
      used: edits.used,
      wasted: edits.wasted,
      expiry: edits.expiry,
      ...patch,
      editsKey: keyOf(row),
    });
  };
  const addRow = () =>
    setRows((all) => [...all.map((r) => ({ ...r, open: false })), newRow()]);
  const removeRow = (id) => {
    setRows((all) => all.filter((r) => r.id !== id));
    clearError(id);
  };

  // what is wrong with a row before sending it, or null
  const problemOf = (row) => {
    if (!row.material) return 'Choose what was made.';
    if (!(Number(row.quantity) > 0)) return 'Enter how much was made.';
    const recipe = recipeOf(row);
    if (!recipe) return 'Its recipe is still loading. Try again in a moment.';
    if (recipe.error) return recipe.error;
    const edits = editsOf(row);
    const bad = recipe.data.inputs.find(
      (i) => usedOf(i, edits) === '' || !(Number(usedOf(i, edits)) >= 0)
    );
    if (bad) return `Enter how much ${bad.material.name} was used (0 if none).`;
    const over = recipe.data.inputs.find(
      (i) =>
        wastedOf(i, edits) !== '' &&
        !(
          Number(wastedOf(i, edits)) >= 0 &&
          Number(wastedOf(i, edits)) <= Number(usedOf(i, edits))
        )
    );
    if (over) {
      return `${over.material.name}: what was wasted is part of the total used, so it can be 0 up to ${fmt(usedOf(over, edits))}.`;
    }
    return null;
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    const filled = rows.filter((r) => !isBlank(r));
    if (!filled.length) {
      setMessage({ error: true, text: 'Add what was made.' });
      return;
    }
    const problems = {};
    filled.forEach((row) => {
      const problem = problemOf(row);
      if (problem) problems[row.id] = problem;
    });
    if (Object.keys(problems).length) {
      setRowErrors(problems);
      setRows((all) =>
        all.map((r) => (problems[r.id] ? { ...r, open: true } : r))
      );
      const n = Object.keys(problems).length;
      setMessage({
        error: true,
        text: `${n} ${n === 1 ? 'row needs' : 'rows need'} fixing. Nothing was recorded.`,
      });
      return;
    }
    if (
      shortList.length &&
      !(await askConfirm({
        title: 'Not enough in stock',
        message: `Not enough in stock of ${shortList
          .map(([, t]) => t.name)
          .join(
            ', '
          )} for everything here. Record it anyway? Their stock will go negative until more comes in.`,
        confirmText: 'Record anyway',
      }))
    ) {
      return;
    }
    setSaving(true);
    const response = await recordConversionsService({
      branch,
      rows: filled.map((row) => {
        const { data } = recipeOf(row);
        const edits = editsOf(row);
        const expiry = edits.expiry ?? localDateTime(data.expiryDate);
        const anyWaste = data.inputs.some(
          (i) => Number(wastedOf(i, edits)) > 0
        );
        return {
          material: row.material,
          quantity: Number(row.quantity),
          inputs: data.inputs.map((i) => ({
            material: i.material._id,
            quantity: Number(usedOf(i, edits)),
            wasted: Number(wastedOf(i, edits)) || 0,
          })),
          expiryDate: expiry ? new Date(expiry).toISOString() : null,
          note: row.note.trim() || undefined,
          wasteNote: (anyWaste && row.wasteNote.trim()) || undefined,
        };
      }),
    });
    setSaving(false);
    if (response.error) {
      if (response.rows?.length) {
        const byRow = {};
        response.rows.forEach((r) => {
          if (filled[r.index]) byRow[filled[r.index].id] = r.message;
        });
        setRowErrors(byRow);
        setRows((all) =>
          all.map((r) => (byRow[r.id] ? { ...r, open: true } : r))
        );
      }
      setMessage({ error: true, text: response.error });
      return;
    }
    const made = filled.map((row) => {
      const { data } = recipeOf(row);
      return `${fmt(row.quantity)} ${data.material.unit} of ${data.material.name}`;
    });
    setMessage({
      error: false,
      text: `Recorded: ${made.join(', ')}. ${
        station
          ? `A manager will approve ${filled.length > 1 ? 'them' : 'it'}; the stock moves then.`
          : 'The stock has been updated.'
      }`,
    });
    setRows([newRow()]);
    setRowErrors({});
    // stock changed: fetch the recipes (with their stock) afresh
    asked.current.clear();
    setRecipes({});
    setListVersion((v) => v + 1);
  };

  if (!branches.length) {
    return (
      <p className="p-6 text-sm text-text-gray">
        You are not assigned to a branch yet, so you cannot record conversions.
      </p>
    );
  }

  return (
    <div
      className={`flex flex-col gap-4 max-w-5xl w-full mx-auto text-text-black ${station ? '' : 'p-3 md:p-6'}`}
    >
      {confirmModal}
      {!station && (
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <FaBlender className="text-brand-blue" /> Conversions
          </h1>
          <p className="text-sm text-text-gray">
            Record what you made from ingredients. The ingredients come off the
            stock, and what you made is added to it, ready to sell.
          </p>
        </div>
      )}

      <form
        onSubmit={submit}
        className="bg-white rounded-xl p-4 md:p-5 flex flex-col gap-3 shadow-sm"
      >
        {branches.length > 1 && (
          <label className="flex flex-col gap-1 text-sm md:w-1/3">
            Branch
            <select
              value={branch}
              onChange={(e) => setChosenBranch(e.target.value)}
              className={field}
            >
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="text-xs text-text-gray">
          One row for each thing made. Open <strong>Ingredients</strong> to see
          the recipe for that amount and change it to what was really used.{' '}
          <strong>Total used</strong> is everything taken from stock,{' '}
          <strong>waste included</strong>; then enter how much of it was wasted
          or bad (spilt, burnt, spoilt), so a low yield can be told apart from
          waste.
        </p>

        <div className="hidden md:grid grid-cols-[2fr_1.2fr_2fr_auto] gap-2 px-3 text-xs font-medium text-text-gray">
          <span>What was made</span>
          <span>How much</span>
          <span>Ingredients</span>
          <span className="w-32" />
        </div>
        {rows.map((row, index) => (
          <MadeRow
            key={row.id}
            row={row}
            number={index + 1}
            prepared={prepared}
            recipe={recipeOf(row)}
            edits={editsOf(row)}
            short={short}
            error={rowErrors[row.id]}
            canRemove={rows.length > 1}
            onChange={(patch) => updateRow(row.id, patch)}
            onEdit={(patch) => editRow(row, patch)}
            onRemove={() => removeRow(row.id)}
          />
        ))}
        {rows.length < MAX_ROWS && (
          <button
            type="button"
            onClick={addRow}
            className="self-start h-9 px-3 rounded-md border border-gray-border text-sm text-brand-blue hover:bg-gray-50 flex items-center gap-2"
          >
            <FaPlus /> Add a row
          </button>
        )}

        {message && (
          <p
            role="status"
            className={`text-sm ${message.error ? 'text-error' : 'text-green-800'}`}
          >
            {message.text}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || !rows.some((r) => !isBlank(r))}
            className="h-10 px-5 rounded-md bg-brand-green text-white text-sm hover:bg-green-shadow1 disabled:opacity-50"
          >
            {saving
              ? 'Recording…'
              : (() => {
                  const n = rows.filter((r) => !isBlank(r)).length;
                  const what = station ? 'production' : 'conversion';
                  return n > 1 ? `Record ${n} items` : `Record ${what}`;
                })()}
          </button>
        </div>
      </form>

      <section className="bg-white rounded-xl p-4 md:p-5 shadow-sm flex flex-col gap-2">
        <h2 className="text-sm font-semibold">
          {station ? 'What you recorded' : 'Conversions recorded'}
        </h2>
        <DayFilter value={range} onChange={setRange} />
        {history.version !== historyKey ? (
          <Spinner />
        ) : (
          <ResponsiveTable
            align="left"
            dense
            rows={history.rows}
            emptyMessage="Nothing recorded on these days."
            columns={[
              {
                key: 'date',
                header: 'When',
                mobile: 'subtitle',
                cell: (c) => when(c.createdAt),
              },
              {
                key: 'made',
                header: 'Made',
                mobile: 'title',
                cell: (c) => (
                  <span className="font-medium">
                    {fmt(c.quantity)} {c.material.unit} {c.material.name}
                  </span>
                ),
              },
              ...(branches.length > 1
                ? [
                    {
                      key: 'branch',
                      header: 'Branch',
                      cell: (c) => c.branch.name,
                    },
                  ]
                : []),
              {
                key: 'used',
                header: 'Ingredients used',
                mobile: 'wide',
                cell: (c) => (
                  <span className="text-xs text-text-gray">
                    {c.inputs
                      .filter((i) => i.quantity > 0)
                      .map(
                        (i) =>
                          `${fmt(i.quantity)} ${i.material.unit} ${i.material.name}${
                            i.wasted > 0 ? `, ${fmt(i.wasted)} wasted` : ''
                          }${
                            i.quantity !== i.recipeQuantity
                              ? ` (recipe ${fmt(i.recipeQuantity)})`
                              : ''
                          }`
                      )
                      .join(', ')}
                  </span>
                ),
              },
              {
                key: 'expiry',
                header: 'Expires',
                cell: (c) => when(c.expiryDate),
              },
              {
                key: 'madeBy',
                header: 'Made by',
                cell: (c) => c.madeBy || '—',
              },
              {
                key: 'approvedBy',
                header: 'Approved by',
                cell: (c) =>
                  c.status === 'approved' ? (
                    c.approvedBy || '—'
                  ) : c.status === 'rejected' ? (
                    <span className="text-error">
                      Rejected{c.rejectedBy ? ` by ${c.rejectedBy}` : ''}
                      {c.reviewNote ? `: ${c.reviewNote}` : ''}
                    </span>
                  ) : station ? (
                    <span className="text-amber-700">
                      Waiting for a manager
                    </span>
                  ) : (
                    <span className="text-amber-700">
                      Waiting ·{' '}
                      <Link
                        href={`${MANAGER_BASE_PATH}/reports/inventory?conversion=${c._id}`}
                        className="underline"
                      >
                        Review
                      </Link>
                    </span>
                  ),
              },
            ]}
          />
        )}
      </section>
    </div>
  );
};

export default Conversions;
