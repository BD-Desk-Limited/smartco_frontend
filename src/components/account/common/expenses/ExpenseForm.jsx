'use client';
import React, { useMemo, useState } from 'react';
import Modal from '@/components/account/admin/ui/Modal';
import {
  createExpenseService,
  updateExpenseService,
} from '@/services/expenseServices';
import { REPEATS, SPLITS, formatDay, todayKey } from './expenseText';

/*
  Add or change an expense. Equipment asks for the price and how many months it lasts; anything else
  for how often it comes. A repeating cost's new amount counts from a day (the old one stays before
  it), unless "it was entered wrong" is ticked.
    meta: the list's { categories, branches, wholeBusiness }; expense: the one to change, or null
*/
const input =
  'h-10 rounded-md border border-gray-border px-2 text-sm w-full focus:outline-none focus:ring-2 focus:ring-brand-green';
const labelText = 'text-xs font-medium text-text-gray';
const OWN = '__own__';
const YEARS = [1, 2, 3, 5, 10];

const startFrom = (expense, meta) => {
  if (!expense) {
    return {
      category: '',
      ownCategory: '',
      name: '',
      where: meta.wholeBusiness ? '' : meta.branches[0]?._id || '',
      split: 'even',
      shares: {},
      repeat: 'monthly',
      date: todayKey(),
      endDate: '',
      amount: '',
      months: '',
      notes: '',
    };
  }
  return {
    category: expense.category,
    ownCategory: '',
    name: expense.name,
    where: expense.branch?._id || '',
    split: expense.split?.method || 'even',
    shares: Object.fromEntries(
      (expense.split?.shares || []).map((s) => [
        String(s.branch),
        String(s.percent),
      ])
    ),
    repeat: expense.repeat,
    date: expense.date,
    endDate: expense.endDate || '',
    amount: String(expense.amount),
    months: expense.usefulLifeMonths ? String(expense.usefulLifeMonths) : '',
    notes: expense.notes || '',
  };
};

const ExpenseForm = ({ meta, expense, money, onClose, onSaved }) => {
  const [form, setForm] = useState(() => startFrom(expense, meta));
  const [amountFrom, setAmountFrom] = useState(todayKey());
  const [wrongBefore, setWrongBefore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const categoryKey =
    form.category === OWN ? form.ownCategory.trim() : form.category;
  const category = meta.categories.find((c) => c.key === form.category);
  const isEquipment = category?.group === 'equipment';
  const repeating = !isEquipment && form.repeat !== 'once';
  const whole = form.where === '';
  const activeBranches = meta.branches.filter((b) => b.active !== false);
  const sharesTotal = useMemo(
    () => Object.values(form.shares).reduce((s, v) => s + (Number(v) || 0), 0),
    [form.shares]
  );
  const amountChanged =
    expense && Number(form.amount) !== Number(expense.amount);

  const groups = [
    [
      'Indirect costs',
      meta.categories.filter((c) => c.group === 'running' && !c.custom),
    ],
    ['Special', meta.categories.filter((c) => c.group !== 'running')],
    ['Your own', meta.categories.filter((c) => c.custom)],
  ];

  const save = async () => {
    setError(null);
    if (!categoryKey) return setError('Choose a category.');
    if (!form.name.trim()) return setError('Give the indirect cost a name.');
    if (!(Number(form.amount) > 0)) return setError('Enter an amount above 0.');
    if (
      whole &&
      form.split === 'custom' &&
      Math.abs(sharesTotal - 100) > 0.01
    ) {
      return setError(`The shares must add up to 100%. Now: ${sharesTotal}%.`);
    }
    const body = {
      name: form.name.trim(),
      category: categoryKey,
      branch: whole ? null : form.where,
      ...(whole
        ? {
            split: {
              method: form.split,
              shares:
                form.split === 'custom'
                  ? Object.entries(form.shares)
                      .filter(([, v]) => Number(v) > 0)
                      .map(([branch, v]) => ({ branch, percent: Number(v) }))
                  : [],
            },
          }
        : {}),
      repeat: isEquipment ? 'once' : form.repeat,
      date: form.date,
      endDate: repeating ? form.endDate || null : null,
      usefulLifeMonths: isEquipment ? Number(form.months) : undefined,
      notes: form.notes,
    };
    if (!expense) body.amount = Number(form.amount);
    else if (amountChanged) {
      body.amount = Number(form.amount);
      if (repeating && !wrongBefore) body.amountFrom = amountFrom;
    }
    setSaving(true);
    const response = expense
      ? await updateExpenseService(expense._id, body)
      : await createExpenseService(body);
    setSaving(false);
    if (response.error) return setError(response.error);
    onSaved(response.data);
  };

  return (
    <Modal
      onClose={onClose}
      label={expense ? 'Change indirect cost' : 'Add an indirect cost'}
      size="lg"
    >
      <div className="p-4 sm:p-5 flex flex-col gap-4 text-sm sm:w-[36rem]">
        <h2 className="text-lg font-semibold">
          {expense ? 'Change indirect cost' : 'Add an indirect cost'}
        </h2>

        {/* what */}
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelText}>Category</span>
            <select
              value={form.category}
              onChange={set('category')}
              className={input}
            >
              <option value="">Choose...</option>
              {groups.map(([name, list]) =>
                list.length ? (
                  <optgroup key={name} label={name}>
                    {list.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label}
                      </option>
                    ))}
                  </optgroup>
                ) : null
              )}
              <option value={OWN}>+ My own category...</option>
            </select>
          </label>
          {form.category === OWN ? (
            <label className="flex flex-col gap-1">
              <span className={labelText}>Your category&apos;s name</span>
              <input
                value={form.ownCategory}
                onChange={set('ownCategory')}
                maxLength={40}
                placeholder="For example: Security"
                className={input}
              />
            </label>
          ) : (
            <label className="flex flex-col gap-1">
              <span className={labelText}>Name</span>
              <input
                value={form.name}
                onChange={set('name')}
                maxLength={80}
                placeholder={
                  isEquipment
                    ? 'For example: Big oven'
                    : 'For example: Shop rent'
                }
                className={input}
              />
            </label>
          )}
          {form.category === OWN && (
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className={labelText}>Name</span>
              <input
                value={form.name}
                onChange={set('name')}
                maxLength={80}
                className={input}
              />
            </label>
          )}
        </div>
        {category?.about && (
          <p className="rounded-md bg-gray-shadow10 px-3 py-2 text-xs">
            {category.about}
          </p>
        )}

        {/* where */}
        <label className="flex flex-col gap-1">
          <span className={labelText}>For</span>
          <select value={form.where} onChange={set('where')} className={input}>
            {meta.wholeBusiness && (
              <option value="">The whole business (shared by branches)</option>
            )}
            {meta.branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        {whole && (
          <fieldset className="flex flex-col gap-2">
            <legend className={`${labelText} mb-1`}>
              Share it between branches
            </legend>
            {SPLITS.map((s) => (
              <label key={s.key} className="flex items-start gap-2">
                <input
                  type="radio"
                  name="split"
                  checked={form.split === s.key}
                  onChange={() => setForm((f) => ({ ...f, split: s.key }))}
                  className="mt-1"
                />
                <span>
                  <span className="font-medium">{s.label}</span>
                  <span className="block text-xs text-text-gray">{s.note}</span>
                </span>
              </label>
            ))}
            {form.split === 'custom' && (
              <div className="flex flex-col gap-2 rounded-md border border-gray-border p-3">
                {activeBranches.map((b) => (
                  <label key={b._id} className="flex items-center gap-2">
                    <span className="flex-1">{b.name}</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={form.shares[b._id] || ''}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          shares: { ...f.shares, [b._id]: e.target.value },
                        }))
                      }
                      className={`${input} w-24`}
                    />
                    <span>%</span>
                  </label>
                ))}
                <span
                  className={`text-xs ${Math.abs(sharesTotal - 100) > 0.01 ? 'text-red-600' : 'text-text-gray'}`}
                >
                  Total: {sharesTotal}% (must be 100%)
                </span>
              </div>
            )}
          </fieldset>
        )}

        {/* how much, when */}
        {isEquipment ? (
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className={labelText}>Price paid</span>
              <input
                type="number"
                min={0}
                value={form.amount}
                onChange={set('amount')}
                className={input}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>Date bought</span>
              <input
                type="date"
                value={form.date}
                onChange={set('date')}
                className={input}
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className={labelText}>How many months will it last?</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={600}
                  value={form.months}
                  onChange={set('months')}
                  className={`${input} w-28`}
                />
                {YEARS.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() =>
                      setForm((f) => ({ ...f, months: String(y * 12) }))
                    }
                    className="h-8 px-2 rounded-md border border-gray-border text-xs hover:bg-gray-shadow10"
                  >
                    {y} year{y === 1 ? '' : 's'}
                  </button>
                ))}
              </div>
              {Number(form.amount) > 0 && Number(form.months) > 0 && (
                <span className="text-xs text-text-gray">
                  That is about{' '}
                  {money(Number(form.amount) / Number(form.months))} a month for{' '}
                  {form.months} months.
                </span>
              )}
            </label>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className={labelText}>How often</span>
              <select
                value={form.repeat}
                onChange={set('repeat')}
                className={input}
              >
                {REPEATS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>
                Amount{repeating ? ' each time' : ''}
              </span>
              <input
                type="number"
                min={0}
                value={form.amount}
                onChange={set('amount')}
                className={input}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelText}>
                {repeating ? 'Starts on' : 'Date'}
              </span>
              <input
                type="date"
                value={form.date}
                onChange={set('date')}
                className={input}
              />
            </label>
            {repeating && (
              <label className="flex flex-col gap-1">
                <span className={labelText}>Ends on (optional)</span>
                <input
                  type="date"
                  value={form.endDate}
                  min={form.date}
                  onChange={set('endDate')}
                  className={input}
                />
                <span className="text-xs text-text-gray">
                  Leave empty if it keeps coming.
                </span>
              </label>
            )}
          </div>
        )}

        {expense && amountChanged && repeating && (
          <div className="flex flex-col gap-2 rounded-md border border-brand-blue bg-blue-50 p-3">
            <span className="font-medium">The amount changed</span>
            {!wrongBefore && (
              <label className="flex items-center gap-2">
                New amount from
                <input
                  type="date"
                  value={amountFrom}
                  min={form.date}
                  onChange={(e) => setAmountFrom(e.target.value)}
                  className={`${input} w-44`}
                />
              </label>
            )}
            <span className="text-xs text-text-gray">
              {wrongBefore
                ? 'The new amount replaces the old one for every date.'
                : `Before that day it stays ${money(expense.amount)}.`}
            </span>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={wrongBefore}
                onChange={(e) => setWrongBefore(e.target.checked)}
              />
              The old amount was a mistake: correct it for every date
            </label>
          </div>
        )}
        {expense?.amounts?.length > 1 && (
          <div className="text-xs text-text-gray">
            Amount history:{' '}
            {expense.amounts
              .map((a) => `${money(a.amount)} from ${formatDay(a.from)}`)
              .join(' · ')}
          </div>
        )}

        <label className="flex flex-col gap-1">
          <span className={labelText}>Notes (optional)</span>
          <input
            value={form.notes}
            onChange={set('notes')}
            maxLength={300}
            className={input}
          />
        </label>

        {error && (
          <p className="text-red-600" role="alert">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-md border border-gray-border text-text-gray"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="h-10 px-5 rounded-md bg-brand-blue text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ExpenseForm;
