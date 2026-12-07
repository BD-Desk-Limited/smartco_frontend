'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaBlender, FaExclamationTriangle } from 'react-icons/fa';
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
  recordConversionService,
} from '@/services/conversionServices';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  Manager > Conversions: record that a prepared material was made at a branch ("made 10 kg of
  dough"). Its ingredients come off their stock (the recipe for that amount, which can be changed
  to what was really used), and a batch of the prepared material is added, expiring after its
  shelf life (can be changed). Sales then take the prepared material from that stock.
  Per ingredient: the TOTAL used, waste included (what comes off stock), then how much of it was
  wasted or bad, so a yield difference can be told apart from waste (Waste and Losses report).
  Below: the conversions recorded at the manager's branches, by day (today at first).
  station: { branch: { _id, name } }: at a production station (sales point, production staff): the
  branch is fixed, what they record waits for a manager's approval, and their own entries show.
*/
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
  const [form, setForm] = useState({
    branch: '',
    material: '',
    quantity: '',
    note: '',
    wasteNote: '',
  });
  const branch = form.branch || branches[0]?._id || '';
  const quantity = Number(form.quantity);
  const recipeKey =
    branch && form.material && quantity > 0
      ? `${branch}|${form.material}|${quantity}`
      : null;
  const [recipe, setRecipe] = useState({ key: null, data: null, error: null });
  // the amounts changed from the recipe, the waste and the expiry, for this recipe only
  const [edits, setEdits] = useState({
    key: null,
    used: {},
    wasted: {},
    expiry: null,
  });
  const myEdits =
    edits.key === recipeKey ? edits : { used: {}, wasted: {}, expiry: null };
  const edit = (patch) => setEdits({ ...myEdits, ...patch, key: recipeKey });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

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

  useEffect(() => {
    if (!recipeKey) return undefined;
    let live = true;
    const [b, m, q] = recipeKey.split('|');
    // wait for typing to settle
    const timer = setTimeout(() => {
      fetchConversionRecipeService({
        branch: b,
        material: m,
        quantity: q,
      }).then((response) => {
        if (!live) return;
        setRecipe({
          key: recipeKey,
          data: response.data || null,
          error: response.error || null,
        });
      });
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [recipeKey]);

  const current = recipe.key === recipeKey ? recipe : null;
  const inputs = current?.data?.inputs || [];
  const usedOf = (input) =>
    myEdits.used[input.material._id] ?? String(input.recipeQuantity);
  const wastedOf = (input) => myEdits.wasted[input.material._id] ?? '';
  const expiry = myEdits.expiry ?? localDateTime(current?.data?.expiryDate);
  const setUsed = (id, value) =>
    edit({ used: { ...myEdits.used, [id]: value } });
  const setWasted = (id, value) =>
    edit({ wasted: { ...myEdits.wasted, [id]: value } });
  const anyWaste = inputs.some((i) => Number(wastedOf(i)) > 0);
  const short = inputs.filter(
    (i) => Number(usedOf(i)) > Math.max(i.inStock, 0)
  );
  const chosen = (prepared || []).find((p) => p._id === form.material);

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (!current?.data) return;
    const bad = inputs.find(
      (i) => !(Number(usedOf(i)) >= 0) || usedOf(i) === ''
    );
    if (bad) {
      setMessage({
        error: true,
        text: `Enter how much ${bad.material.name} was used (0 if none).`,
      });
      return;
    }
    const overWasted = inputs.find(
      (i) =>
        wastedOf(i) !== '' &&
        !(Number(wastedOf(i)) >= 0 && Number(wastedOf(i)) <= Number(usedOf(i)))
    );
    if (overWasted) {
      setMessage({
        error: true,
        text: `${overWasted.material.name}: what was wasted is part of the total used, so it can be 0 up to ${fmt(usedOf(overWasted))}.`,
      });
      return;
    }
    if (
      short.length &&
      !(await askConfirm(
        `Not enough in stock of ${short
          .map((i) => i.material.name)
          .join(
            ', '
          )}. Record it anyway? Their stock will go negative until more comes in.`
      ))
    ) {
      return;
    }
    setSaving(true);
    const response = await recordConversionService({
      branch,
      material: form.material,
      quantity,
      inputs: inputs.map((i) => ({
        material: i.material._id,
        quantity: Number(usedOf(i)),
        wasted: Number(wastedOf(i)) || 0,
      })),
      expiryDate: expiry ? new Date(expiry).toISOString() : null,
      note: form.note.trim() || undefined,
      wasteNote: (anyWaste && form.wasteNote.trim()) || undefined,
    });
    setSaving(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return;
    }
    setMessage({
      error: false,
      text: station
        ? `Recorded: ${fmt(quantity)} ${current.data.material.unit} of ${current.data.material.name}. A manager will approve it; the stock moves then.`
        : `Recorded: ${fmt(quantity)} ${current.data.material.unit} of ${current.data.material.name}. The stock has been updated.`,
    });
    setForm((f) => ({ ...f, quantity: '', note: '', wasteNote: '' }));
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
        className="bg-white rounded-xl p-4 md:p-5 flex flex-col gap-4 shadow-sm"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {branches.length > 1 && (
            <label className="flex flex-col gap-1 text-sm">
              Branch
              <select
                value={branch}
                onChange={(e) => setForm({ ...form, branch: e.target.value })}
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
          <label className="flex flex-col gap-1 text-sm">
            What was made
            <select
              value={form.material}
              onChange={(e) => setForm({ ...form, material: e.target.value })}
              className={field}
              disabled={!prepared}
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
            How much was made
            <span className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="0"
                className={field}
              />
              <span className="text-text-gray whitespace-nowrap">
                {chosen?.unit}
              </span>
            </span>
          </label>
        </div>

        {recipeKey && !current && <Spinner />}
        {current?.error && (
          <p className="text-sm text-error">{current.error}</p>
        )}

        {current?.data && (
          <>
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold">Ingredients used</h2>
              <p className="text-xs text-text-gray">
                Filled in from the recipe for this amount.{' '}
                <strong>Total used</strong> is everything taken from stock for
                this batch, <strong>waste included</strong>. Then enter how much
                of that total was wasted or bad (spilt, burnt, spoilt), so a low
                yield can be told apart from waste.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[28rem]">
                  <thead>
                    <tr className="text-left text-text-gray border-b border-gray-border">
                      <th className="py-2 pr-3 font-medium">Ingredient</th>
                      <th className="py-2 pr-3 font-medium text-right">
                        Recipe
                      </th>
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
                      const low = Number(usedOf(i)) > Math.max(i.inStock, 0);
                      return (
                        <tr
                          key={i.material._id}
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
                                value={usedOf(i)}
                                onChange={(e) =>
                                  setUsed(i.material._id, e.target.value)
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
                                value={wastedOf(i)}
                                onChange={(e) =>
                                  setWasted(i.material._id, e.target.value)
                                }
                                placeholder="0"
                                aria-label={`${i.material.name}: of the total, wasted or bad`}
                                className={`h-9 w-24 rounded-md border px-2 ${
                                  Number(wastedOf(i)) > Number(usedOf(i))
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
                                aria-label="Not enough in stock"
                              />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-sm">
                Expires on
                <input
                  type="datetime-local"
                  value={expiry}
                  onChange={(e) => edit({ expiry: e.target.value })}
                  className={field}
                />
                <span className="text-[11px] text-text-gray">
                  {current.data.material.shelfLifeMinutes
                    ? `From its shelf life of ${formatShelfLife(current.data.material.shelfLifeMinutes)}.`
                    : 'No shelf life set for it; leave empty if it does not expire.'}
                </span>
              </label>
              <label className="flex flex-col gap-1 text-sm md:col-span-2">
                Note (optional)
                <input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  maxLength={500}
                  placeholder="e.g. morning batch"
                  className={field}
                />
              </label>
              {anyWaste && (
                <label className="flex flex-col gap-1 text-sm md:col-span-3">
                  What happened to the wasted material? (optional)
                  <input
                    value={form.wasteNote}
                    onChange={(e) =>
                      setForm({ ...form, wasteNote: e.target.value })
                    }
                    maxLength={500}
                    placeholder="e.g. flour was damp, 2 kg thrown away"
                    className={field}
                  />
                </label>
              )}
            </div>
          </>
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
            disabled={!current?.data || saving}
            className="h-10 px-5 rounded-md bg-brand-green text-white text-sm hover:bg-green-shadow1 disabled:opacity-50"
          >
            {saving
              ? 'Recording…'
              : station
                ? 'Record production'
                : 'Record conversion'}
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
