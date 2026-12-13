'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { FaPlus, FaReceipt, FaExclamationTriangle } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  deleteExpenseService,
  fetchExpensesService,
} from '@/services/expenseServices';
import { formatMoney } from '@/components/account/admin/reports/reportFormat';
import ExpenseForm from './ExpenseForm';
import { formatDay, repeatLabel, splitLabel } from './expenseText';

/*
  Expenses (admins with the Expenses permission; managers given it, for their own branches): the
  running costs of the business that are not stock. The Net profit report (Pro) takes them off the
  gross profit. Server: controllers/expenseController.js.
    purchasesLink / reportLink: where Material Purchases and the Net profit report are for this user
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap text-left';
const td = 'px-3 py-2 align-top';
const STATUS = [
  { key: 'active', label: 'Still running' },
  { key: 'once', label: 'One-off' },
  { key: 'ended', label: 'Ended' },
  { key: '', label: 'All' },
];

const Expenses = ({ purchasesLink, reportLink }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState(null); // {} new, or the expense
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [where, setWhere] = useState('');
  const [status, setStatus] = useState('active');
  const [showHelp, setShowHelp] = useState(true);
  const [confirm, confirmModal] = useConfirm();

  useEffect(() => {
    let current = true;
    fetchExpensesService().then(({ data: next, error: failed }) => {
      if (!current) return;
      setError(failed || null);
      if (next) setData(next);
    });
    return () => {
      current = false;
    };
  }, [reload]);

  const currency = data?.currency;
  const money = useCallback((v) => formatMoney(v, currency), [currency]);

  const rows = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.items.filter(
      (e) =>
        (!status || e.status === status) &&
        (!category || e.category === category) &&
        (!where || (where === 'whole' ? !e.branch : e.branch?._id === where)) &&
        (!q ||
          e.name.toLowerCase().includes(q) ||
          e.notes?.toLowerCase().includes(q))
    );
  }, [data, search, status, category, where]);

  const remove = async (expense) => {
    const yes = await confirm({
      title: 'Delete this indirect cost?',
      message: `"${expense.name}" will be removed from every report, for every date.\n\nIf the cost has only stopped (for example, you moved out), change it and give it an end date instead. Then the months before stay counted.`,
      confirmText: 'Delete',
      danger: true,
    });
    if (!yes) return;
    const { error: failed } = await deleteExpenseService(expense._id);
    if (failed) return setError(failed);
    setReload((n) => n + 1);
  };

  if (error && !data) {
    return (
      <div className="p-5">
        <ErrorInterface error={error} />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  const usedCategories = data.categories.filter((c) =>
    data.items.some((e) => e.category === c.key)
  );

  return (
    <div className="flex flex-col gap-4 p-3 md:p-6 max-w-6xl w-full mx-auto text-text-black">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <FaReceipt className="text-brand-blue" /> Indirect costs
          </h1>
          <p className="text-sm text-text-gray">
            The money the business spends to keep running, beyond what goes into
            the products: rent, salaries, light, fuel, repairs.{' '}
            {reportLink && (
              <>
                See what is left after them in the{' '}
                <Link
                  href={reportLink}
                  className="text-brand-blue hover:underline"
                >
                  Net profit report
                </Link>
                .
              </>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({})}
          disabled={!data.branches.length}
          className="h-10 px-4 rounded-md bg-brand-blue text-white text-sm flex items-center gap-2 disabled:opacity-50"
        >
          <FaPlus className="text-xs" /> Add an indirect cost
        </button>
      </div>

      {/* the rules, in simple words */}
      <section className="rounded-xl border border-amber-300 bg-amber-50 p-3 md:p-4 text-sm flex flex-col gap-2">
        <div className="flex items-start gap-2">
          <FaExclamationTriangle
            className="text-amber-600 mt-0.5 shrink-0"
            aria-hidden
          />
          <p>
            <span className="font-semibold">
              Raw materials and packaging are not indirect costs.
            </span>{' '}
            Record them in{' '}
            {purchasesLink ? (
              <Link
                href={purchasesLink}
                className="text-brand-blue hover:underline"
              >
                Material Purchases
              </Link>
            ) : (
              'Material Purchases'
            )}
            . They are already counted as the cost of what you sold. If you
            enter them here too, they are counted twice.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          aria-expanded={showHelp}
          className="self-start text-xs text-brand-blue hover:underline"
        >
          {showHelp ? 'Hide how it works' : 'How it works'}
        </button>
        {showHelp && (
          <ul className="list-disc pl-5 flex flex-col gap-1 text-text-black">
            {data.help
              .filter((h) => !/Material Purchases/.test(h))
              .map((h) => (
                <li key={h}>{h}</li>
              ))}
          </ul>
        )}
      </section>

      <section className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-gray-border bg-white p-3 flex flex-col gap-1">
          <span className="text-xs text-text-gray uppercase tracking-wide">
            Costs a month now
          </span>
          <span className="text-xl font-bold">
            {money(data.totals.monthly)}
          </span>
          <span className="text-xs text-text-gray">
            Costs that repeat, and equipment still being paid off
          </span>
        </div>
        <div className="rounded-xl border border-gray-border bg-white p-3 flex flex-col gap-1">
          <span className="text-xs text-text-gray uppercase tracking-wide">
            Still running
          </span>
          <span className="text-xl font-bold">
            {data.items.filter((e) => e.status === 'active').length}
          </span>
          <span className="text-xs text-text-gray">
            of {data.items.length} indirect costs
          </span>
        </div>
      </section>

      <section className="bg-white rounded-xl p-3 md:p-4 shadow-sm flex flex-col gap-3">
        <div className="flex flex-wrap gap-2 text-sm">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className="h-9 rounded-md border border-gray-border px-2 w-full sm:w-52 focus:outline-none focus:ring-2 focus:ring-brand-green"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Category"
            className="h-9 rounded-md border border-gray-border px-2"
          >
            <option value="">Every category</option>
            {usedCategories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
          <select
            value={where}
            onChange={(e) => setWhere(e.target.value)}
            aria-label="Branch"
            className="h-9 rounded-md border border-gray-border px-2"
          >
            <option value="">Everywhere</option>
            {data.wholeBusiness && (
              <option value="whole">Whole business</option>
            )}
            {data.branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
          <div className="flex rounded-md border border-gray-border overflow-hidden">
            {STATUS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setStatus(s.key)}
                aria-pressed={status === s.key}
                className={`px-3 h-9 text-sm ${status === s.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}

        {rows.length === 0 ? (
          <p className="text-sm text-text-gray text-center py-8">
            {data.items.length
              ? 'No indirect cost matches.'
              : 'No indirect costs yet. Start with the big ones: rent and salaries.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-shadow10">
                <tr>
                  <th className={th}>Indirect cost</th>
                  <th className={th}>For</th>
                  <th className={th}>How often</th>
                  <th className={`${th} text-right`}>Amount</th>
                  <th className={`${th} text-right`}>A month</th>
                  <th className={th}>Dates</th>
                  <th className={th}>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e._id} className="border-t border-gray-border">
                    <td className={td}>
                      <div className="font-medium">{e.name}</div>
                      <div className="text-xs text-text-gray">
                        {e.categoryLabel}
                        {e.notes ? ` · ${e.notes}` : ''}
                      </div>
                    </td>
                    <td className={td}>
                      {e.branch ? (
                        e.branch.name
                      ) : (
                        <>
                          Whole business
                          <div className="text-xs text-text-gray">
                            {splitLabel(e.split)}
                          </div>
                        </>
                      )}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      {e.group === 'equipment'
                        ? `Over ${e.usefulLifeMonths} months`
                        : repeatLabel(e.repeat)}
                    </td>
                    <td
                      className={`${td} text-right tabular-nums whitespace-nowrap`}
                    >
                      {money(e.amount)}
                    </td>
                    <td
                      className={`${td} text-right tabular-nums whitespace-nowrap`}
                    >
                      {e.monthly === null ? '-' : money(e.monthly)}
                    </td>
                    <td className={`${td} whitespace-nowrap text-xs`}>
                      {formatDay(e.date)}
                      {e.endDate ? ` to ${formatDay(e.endDate)}` : ''}
                      {e.status === 'ended' && (
                        <span className="ml-1 rounded bg-gray-shadow10 px-1">
                          ended
                        </span>
                      )}
                    </td>
                    <td className={`${td} whitespace-nowrap text-right`}>
                      {e.canEdit && (
                        <span className="flex gap-3 justify-end">
                          <button
                            type="button"
                            onClick={() => setEditing(e)}
                            className="text-brand-blue hover:underline"
                          >
                            Change
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(e)}
                            className="text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing && (
        <ExpenseForm
          meta={data}
          expense={editing._id ? editing : null}
          money={money}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            setReload((n) => n + 1);
          }}
        />
      )}
      {confirmModal}
    </div>
  );
};

export default Expenses;
