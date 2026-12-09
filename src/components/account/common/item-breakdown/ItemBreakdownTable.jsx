'use client';
import React, { useMemo, useState } from 'react';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { formatCount } from '@/components/account/admin/reports/reportFormat';

/*
  The items (materials) a set of sales used, added up: a prepared material is one item. Shared by
  the Item Sales Breakdown report (sales on the server, with cost) and the till's offline sales
  (not yet on the server: no cost). Filter by type (raw, prepared, packaging) and search.
    rows: [{ material: { _id, name, unit, type, category }, sold, rewards, total, cost?, sales }]
    money: formats an amount (with cost); null: no cost column
    types: which type filters to offer (the till only knows packaging apart)
*/
const TYPES = [
  { value: '', label: 'All items' },
  { value: 'raw', label: 'Raw' },
  { value: 'prepared', label: 'Prepared' },
  { value: 'packaging', label: 'Packaging' },
];
const TYPE_LABEL = { raw: 'Raw', prepared: 'Prepared', packaging: 'Packaging' };
const qty = (n) => formatCount(n);

const ItemBreakdownTable = ({
  rows,
  money = null,
  emptyMessage,
  types = ['', 'raw', 'prepared', 'packaging'],
}) => {
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!type || r.material.type === type) &&
        (!term || r.material.name.toLowerCase().includes(term))
    );
  }, [rows, type, search]);
  const anyRewards = rows.some((r) => r.rewards > 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="tablist"
          aria-label="Item type"
          className="flex rounded-md border border-gray-border overflow-hidden"
        >
          {TYPES.filter((t) => types.includes(t.value)).map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={type === t.value}
              onClick={() => setType(t.value)}
              className={`h-9 px-3 text-sm ${type === t.value ? 'bg-brand-blue text-white' : 'bg-white text-text-black'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Find an item"
          aria-label="Find an item"
          className="h-9 w-44 rounded-md border border-gray-border px-2 text-sm"
        />
      </div>
      <ResponsiveTable
        align="right"
        rows={shown}
        getRowKey={(r) => r.material._id}
        maxHeightClass="md:max-h-[65vh]"
        emptyMessage={
          search || type ? 'No items match.' : emptyMessage || 'Nothing sold.'
        }
        columns={[
          {
            key: 'item',
            header: 'Item',
            align: 'left',
            mobile: 'title',
            sticky: true,
            cell: (r) => (
              <span className="font-medium uppercase">
                {r.material.name}
                <span className="block text-[11px] font-normal normal-case text-text-gray">
                  {TYPE_LABEL[r.material.type] || ''}
                  {r.material.category ? ` · ${r.material.category}` : ''}
                </span>
              </span>
            ),
          },
          {
            key: 'sold',
            header: 'Used by sales',
            mobile: 'field',
            cell: (r) => (
              <span className="whitespace-nowrap">
                {qty(r.sold)} {r.material.unit}
              </span>
            ),
          },
          ...(anyRewards
            ? [
                {
                  key: 'rewards',
                  header: 'Given as rewards',
                  mobile: 'field',
                  cell: (r) =>
                    r.rewards ? (
                      <span className="whitespace-nowrap">
                        {qty(r.rewards)} {r.material.unit}
                      </span>
                    ) : (
                      <span className="text-text-gray">—</span>
                    ),
                },
                {
                  key: 'total',
                  header: 'Total',
                  mobile: 'badge',
                  cell: (r) => (
                    <span className="font-semibold whitespace-nowrap">
                      {qty(r.total)} {r.material.unit}
                    </span>
                  ),
                },
              ]
            : []),
          {
            key: 'sales',
            header: 'Sales',
            mobile: 'subtitle',
            mobileLabel: 'In sales',
            cell: (r) => `${qty(r.sales)} sale${r.sales === 1 ? '' : 's'}`,
          },
          ...(money
            ? [
                {
                  key: 'cost',
                  header: 'Cost',
                  mobile: anyRewards ? 'field' : 'badge',
                  cell: (r) => (
                    <span className="whitespace-nowrap">{money(r.cost)}</span>
                  ),
                },
              ]
            : []),
        ]}
      />
    </div>
  );
};

export default ItemBreakdownTable;
