'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaChevronDown,
  FaChevronUp,
  FaExchangeAlt,
  FaFilter,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { fetchStockMovementsReportService } from '@/services/reportServices';
import { fetchCountListsService } from '@/services/stockSetupServices';
import { MaterialChecklist } from '../stock-reconciliation/CountLists';
import KpiCard from '../../commons/KpiCard';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  "Stock Movements" tab: per material (and branch), the system's stock over the period:
    opening + purchase + transfer in + made - transfer out - waste = closing + actual usage
  Actual usage (what went) against theoretical (what the till's sales and production used by their
  recipes): the variance is what stock takes in the period found (negative: short). An item not
  counted in the period has no variance to find. Raw and prepared materials have their own tabs
  (products are not stock: they are made from materials when sold).
  Every entry goes by when it happened, so a past day reads the same whenever the report is run.
  A row opens the material's stock page (its batches and day-by-day movements).
  Focus: a count list (of the branches shown) and / or chosen materials; those are listed first,
  the rest under "Other materials" (collapsed).
*/
const TYPES = [
  { value: 'raw', label: 'Raw material' },
  { value: 'prepared', label: 'Prepared material' },
];
const qty = (n) => formatCount(n);
const signed = (n) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatCount(Math.abs(n))}`;
const tone = (n) =>
  n < -1e-6 ? 'text-error' : n > 1e-6 ? 'text-amber-700' : 'text-green-700';
const dayText = (value) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
const num = (key, header, extra = {}) => ({
  key,
  header,
  align: 'right',
  cell: (r) => <span className="whitespace-nowrap">{qty(r[key])}</span>,
  ...extra,
});

const StockMovements = ({ filters, onLoaded, openDetail }) => {
  const { from, to, branchIds } = filters;
  const [type, setType] = useState('raw');
  const [search, setSearch] = useState('');
  const [countedOnly, setCountedOnly] = useState(false);
  const [listId, setListId] = useState('');
  const [picked, setPicked] = useState([]);
  const [picking, setPicking] = useState(false);
  const [showOthers, setShowOthers] = useState(false);
  const [lists, setLists] = useState([]);
  const requestKey = JSON.stringify({ from, to, branchIds, type });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchStockMovementsReportService(JSON.parse(requestKey)).then(
      (response) => {
        if (!current) return;
        if (response.data) setData(response.data);
        setResult({ key, error: response.error || null });
      }
    );
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  // the count lists of the branches shown (each branch has its own)
  const listBranches = JSON.stringify(
    branchIds?.length
      ? branchIds
      : (data?.filters.branches || []).map((b) => String(b._id))
  );
  const branchNames = JSON.stringify(
    Object.fromEntries(
      (data?.filters.branches || []).map((b) => [String(b._id), b.name])
    )
  );
  useEffect(() => {
    let live = true;
    const ids = JSON.parse(listBranches);
    const names = JSON.parse(branchNames);
    Promise.all(ids.map((b) => fetchCountListsService(b))).then((results) => {
      if (!live) return;
      setLists(
        results.flatMap((r, i) =>
          (r.data || []).map((l) => ({
            _id: l._id,
            name:
              ids.length > 1 ? `${l.name} · ${names[ids[i]] || ''}` : l.name,
            materials: (l.materials || []).map((m) => String(m._id)),
            branch: ids[i],
          }))
        )
      );
    });
    return () => {
      live = false;
    };
  }, [listBranches, branchNames]);

  const money = useCallback(
    (value) => formatMoney(value, data?.currency),
    [data?.currency]
  );
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.rows || []).filter(
      (r) =>
        (!term || r.material.name.toLowerCase().includes(term)) &&
        (!countedOnly || r.counted)
    );
  }, [data, search, countedOnly]);
  const list = lists.find((l) => l._id === listId);
  // a list is its branch's; chosen materials count at every branch
  const listed = useMemo(() => new Set(list?.materials || []), [list]);
  const focused = Boolean(list) || picked.length > 0;
  const inFocus = (r) =>
    picked.includes(r.material._id) ||
    (listed.has(r.material._id) && String(r.branch._id) === list.branch);
  const mine = focused ? rows.filter(inFocus) : rows;
  const others = focused ? rows.filter((r) => !inFocus(r)) : [];
  // the materials to choose from: those in the report (this tab)
  const choices = useMemo(() => {
    const seen = new Map();
    for (const r of data?.rows || []) seen.set(r.material._id, r.material);
    return [...seen.values()]
      .map((m) => ({ _id: m._id, name: m.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);
  const manyBranches = new Set(rows.map((r) => r.branch._id)).size > 1;
  const prepared = type === 'prepared';
  const typeLabel = TYPES.find((t) => t.value === type).label;

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const worst = data.rows.find((r) => r.varianceValue < 0);
    const insight = t.items
      ? `${typeLabel}s between ${rangeLabel(from, to)}: ${t.items} item${t.items === 1 ? '' : 's'}, ${money(t.closingValue)} in stock at the end. ${
          t.counted
            ? `${t.counted} ${t.counted === 1 ? 'was' : 'were'} counted: ${money(Math.abs(t.short))} more went than the recipes account for${t.over ? `, ${money(t.over)} less` : ''}.${
                worst
                  ? ` Most lost: ${worst.material.name.toUpperCase()} (${money(Math.abs(worst.varianceValue))}).`
                  : ''
              }`
            : 'None was counted in this period, so no variance could be found.'
        }`
      : '';
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: data.rows.length
        ? {
            title: 'Stock Movements',
            fileName: `stock-movements_${type}_${from}_${to}`,
            metadata: {
              Report: `Stock Movements (${typeLabel})`,
              Period: rangeLabel(from, to),
              Figures:
                'system stock; entries by when they happened; variance = what stock takes in the period corrected',
              Price:
                'average cost of the stock held now (else the latest cost)',
              Generated: new Date().toLocaleString(),
            },
            data: data.rows.map((r) => ({
              Item: r.material.name.toUpperCase(),
              Branch: r.branch.name,
              Unit: r.material.unit,
              Opening: r.opening,
              Purchase: r.purchase,
              'Transfer in': r.transferIn,
              Made: r.made,
              'Transfer out': r.transferOut,
              Waste: r.waste,
              Closing: r.closing,
              'Actual usage': r.actualUsage,
              'Theo / till usage': r.theoreticalUsage,
              Variance: r.variance,
              'Unit price': r.unitPrice,
              'Variance value': r.varianceValue,
              'Closing value': r.closingValue,
              Counted: r.counted ? new Date(r.counted).toLocaleString() : '',
            })),
            totals: {
              Item: 'Total',
              Branch: '',
              Unit: '',
              Opening: '',
              Purchase: '',
              'Transfer in': '',
              Made: '',
              'Transfer out': '',
              Waste: '',
              Closing: '',
              'Actual usage': '',
              'Theo / till usage': '',
              Variance: '',
              'Unit price': '',
              'Variance value': t.varianceValue,
              'Closing value': t.closingValue,
              Counted: '',
            },
          }
        : null,
    });
  }, [data, from, to, type, typeLabel, money, onLoaded]);

  if (error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <ErrorInterface error={error} />
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-brand-blue text-sm hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <Spinner />;

  const t = data.totals;
  const open = (r) =>
    openDetail?.('material-stock-levels', {
      kind: 'stock',
      itemKind: 'material',
      item: { _id: r.material._id, name: r.material.name },
      branch: r.branch,
    });

  // the columns, and a table of some rows with their own totals
  const columns = [
    {
      key: 'item',
      header: 'Item',
      align: 'left',
      mobile: 'title',
      sticky: true,
      cell: (r) => (
        <span className="font-medium uppercase">
          {r.material.name}
          <span className="block text-[11px] font-normal normal-case text-text-gray whitespace-nowrap">
            {r.material.unit}
            {manyBranches ? ` · ${r.branch.name}` : ''}
            {r.counted ? ` · counted ${dayText(r.counted)}` : ' · not counted'}
          </span>
        </span>
      ),
    },
    num('opening', 'Opening', { mobile: 'field' }),
    num('purchase', 'Purchase', { mobile: 'hidden' }),
    num('transferIn', 'Transfer in', { mobile: 'hidden' }),
    ...(prepared ? [num('made', 'Made', { mobile: 'hidden' })] : []),
    num('transferOut', 'Transfer out', { mobile: 'hidden' }),
    num('waste', 'Waste', { mobile: 'hidden' }),
    num('closing', 'Closing', { mobile: 'subtitle' }),
    num('actualUsage', 'Actual usage', { mobile: 'field' }),
    num('theoreticalUsage', 'Theo / till usage', {
      mobile: 'field',
      mobileLabel: 'Recipes used',
    }),
    {
      key: 'variance',
      header: 'Variance',
      align: 'right',
      mobile: 'badge',
      cell: (r) => (
        <span
          className={`whitespace-nowrap font-semibold ${r.counted || r.variance ? tone(r.variance) : 'text-text-gray'}`}
        >
          {r.counted || r.variance ? signed(r.variance) : '—'}
        </span>
      ),
    },
    {
      key: 'unitPrice',
      header: 'Unit price',
      align: 'right',
      mobile: 'hidden',
      cell: (r) => (
        <span className="whitespace-nowrap">{money(r.unitPrice)}</span>
      ),
    },
    {
      key: 'varianceValue',
      header: 'Variance value',
      align: 'right',
      mobile: 'field',
      cell: (r) => (
        <span
          className={`whitespace-nowrap ${r.varianceValue ? tone(r.varianceValue) : 'text-text-gray'}`}
        >
          {r.varianceValue < 0 ? '−' : r.varianceValue > 0 ? '+' : ''}
          {money(Math.abs(r.varianceValue))}
        </span>
      ),
    },
    {
      key: 'closingValue',
      header: 'Closing value',
      align: 'right',
      mobile: 'hidden',
      cell: (r) => (
        <span className="whitespace-nowrap">{money(r.closingValue)}</span>
      ),
    },
  ];
  const table = (list, main) => {
    const varianceValue = list.reduce((sum, r) => sum + r.varianceValue, 0);
    const closingValue = list.reduce((sum, r) => sum + r.closingValue, 0);
    return (
      <ResponsiveTable
        align="right"
        rows={list}
        getRowKey={(r) => `${r.material._id}|${r.branch._id}`}
        onRowClick={open}
        maxHeightClass="md:max-h-[65vh]"
        emptyMessage={
          !main
            ? 'Nothing here.'
            : focused
              ? 'None of these has stock or movement in this period.'
              : search || countedOnly
                ? 'No items match.'
                : `No ${typeLabel.toLowerCase()} stock or movement in this period.`
        }
        columns={columns}
        footer={
          list.length > 0 && (
            <p className="px-3 py-2 text-sm text-right border-t border-gray-border">
              {main && !focused && !search && !countedOnly
                ? 'Total'
                : `Total of these ${list.length}`}
              : variance{' '}
              <b className={tone(varianceValue)}>
                {varianceValue < 0 ? '−' : ''}
                {money(Math.abs(varianceValue))}
              </b>{' '}
              · closing stock <b>{money(closingValue)}</b>
            </p>
          )
        }
      />
    );
  };

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      <section className="flex flex-wrap justify-center gap-3">
        <KpiCard
          title="Closing stock"
          value={money(t.closingValue)}
          subText={`${t.items} item${t.items === 1 ? '' : 's'} at the end of the period`}
          color="bg-brand-blue"
        />
        <KpiCard
          title="Variance"
          value={`${t.varianceValue < 0 ? '−' : ''}${money(Math.abs(t.varianceValue))}`}
          subText={
            t.counted
              ? `short ${money(Math.abs(t.short))} · over ${money(t.over)}`
              : 'nothing counted in this period'
          }
          color={t.varianceValue < 0 ? 'bg-error' : 'bg-brand-green'}
        />
        <KpiCard
          title="Counted"
          value={`${qty(t.counted)} of ${qty(t.items)}`}
          subText="items a stock take counted in the period"
          color="bg-amber-600"
        />
      </section>

      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-black flex items-center gap-2">
              <FaExchangeAlt className="text-brand-blue" /> Stock Movements
            </h2>
            <p className="text-xs text-text-gray">
              System stock, entries by when they happened. The variance is what
              stock takes in the period found; an item not counted has none.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Material type"
              className="flex rounded-md border border-gray-border overflow-hidden"
            >
              {TYPES.map((x) => (
                <button
                  key={x.value}
                  type="button"
                  role="tab"
                  aria-selected={type === x.value}
                  onClick={() => setType(x.value)}
                  className={`h-9 px-3 text-sm ${type === x.value ? 'bg-brand-blue text-white' : 'bg-white text-text-black'}`}
                >
                  {x.label}
                </button>
              ))}
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find an item"
              aria-label="Find an item"
              className="h-9 w-40 rounded-md border border-gray-border px-2 text-sm"
            />
            <label className="flex items-center gap-1 text-sm">
              <input
                type="checkbox"
                checked={countedOnly}
                onChange={(e) => setCountedOnly(e.target.checked)}
              />
              Counted only
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <FaFilter className="text-text-gray" aria-hidden />
            <select
              value={listId}
              onChange={(e) => setListId(e.target.value)}
              aria-label="Count list"
              className="h-9 rounded-md border border-gray-border px-2"
            >
              <option value="">
                {lists.length ? 'No count list' : 'No count lists'}
              </option>
              {lists.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setPicking((v) => !v)}
              aria-expanded={picking}
              className="h-9 px-3 rounded-md border border-gray-border flex items-center gap-2"
            >
              {picked.length
                ? `${picked.length} material${picked.length === 1 ? '' : 's'} chosen`
                : 'Choose materials'}
              {picking ? <FaChevronUp /> : <FaChevronDown />}
            </button>
            {focused && (
              <button
                type="button"
                onClick={() => {
                  setListId('');
                  setPicked([]);
                }}
                className="text-brand-blue hover:underline"
              >
                Show all together
              </button>
            )}
          </div>
          {picking && (
            <div className="max-w-md">
              <MaterialChecklist
                materials={choices}
                picked={picked}
                onChange={setPicked}
              />
            </div>
          )}
          {focused && (
            <p className="text-xs text-text-gray">
              Showing {list ? <b>{list.name}</b> : null}
              {list && picked.length ? ' and ' : ''}
              {picked.length ? `${picked.length} chosen` : ''} first (
              {mine.length}); the other {others.length} item
              {others.length === 1 ? '' : 's'} are under Other materials.
            </p>
          )}
        </div>

        <div
          className={`flex flex-col gap-3 ${loading ? 'opacity-60 pointer-events-none' : ''}`}
        >
          {table(mine, true)}
          {focused && others.length > 0 && (
            <section className="flex flex-col gap-2 border-t border-gray-border pt-3">
              <button
                type="button"
                onClick={() => setShowOthers((v) => !v)}
                aria-expanded={showOthers}
                className="flex items-center justify-between gap-2 text-left font-semibold text-text-black"
              >
                <span>
                  Other materials ({others.length})
                  <span className="block text-xs font-normal text-text-gray">
                    Not on the list or chosen.
                  </span>
                </span>
                {showOthers ? <FaChevronUp /> : <FaChevronDown />}
              </button>
              {showOthers && table(others, false)}
            </section>
          )}
        </div>
      </section>
    </div>
  );
};

export default StockMovements;
