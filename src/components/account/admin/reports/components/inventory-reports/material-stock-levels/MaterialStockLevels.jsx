'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaBell, FaPen, FaSearch, FaSlidersH } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { fetchStockLevelsService } from '@/services/reportServices';
import { formatCount, rangeLabel } from '../../../reportFormat';
import StockLevelsModal, { LevelPill } from './StockLevelsModal';
import BulkUpdate from '@/components/account/common/bulk-update/BulkUpdate';
import StockItemDetail from './StockItemDetail';

/*
  "Material Stock Levels" tab: how much of each item there is at each branch, how fast it is used
  (average per day over the period at the top), how many days it will last, and its status level.
    All / Raw / Prepared materials: by their batches, with the soonest expiry and the last
      reconciliation (prepared materials get their stock from conversions); products by how many
      can be made from the materials in stock
    Configure status levels: the levels of all materials / products; the pencil on an item's status:
      its own levels
  Gives the page its branch list, insight and export through onLoaded.
*/
const TYPES = [
  { value: 'all', label: 'All materials' },
  { value: 'raw', label: 'Raw materials' },
  { value: 'prepared', label: 'Prepared materials' },
  { value: 'product', label: 'Products' },
];
const SORTS = [
  { value: 'days', label: 'Days left (fewest first)' },
  { value: 'name', label: 'Name (A-Z)' },
  { value: 'expiry', label: 'Expiry (soonest first)' },
  { value: 'reconciled', label: 'Last reconciled (oldest first)' },
];
const SOON_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

// an expiry: the date, and the time when it has one (prepared batches can keep only hours)
const expiryText = (value) => {
  if (!value) return null;
  const d = new Date(value);
  const time =
    d.getHours() || d.getMinutes()
      ? `, ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
      : '';
  return `${shortDate(d)}${time}`;
};
const shortDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;
const qty = (n) => formatCount(n);
const capital = (text = '') => text.charAt(0).toUpperCase() + text.slice(1);

// detail / openDetail / goBack: the drill-in (InventoryReports): an item's own page
const MaterialStockLevels = ({
  filters,
  onLoaded,
  initialType = 'all',
  detail = null,
  openDetail,
  goBack,
}) => {
  const { from, to, branchIds } = filters;
  const [type, setType] = useState(initialType);
  const requestKey = JSON.stringify({ from, to, branchIds, type });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('days');
  const [configure, setConfigure] = useState(null); // { kind, item | null }
  const [bulkLevels, setBulkLevels] = useState(false);
  const [notice, setNotice] = useState(null);
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchStockLevelsService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const shown = data && data.type === type ? data : null;
  const rows = useMemo(() => shown?.rows || [], [shown]);
  const kind = type === 'product' ? 'product' : 'material';
  const isProducts = type === 'product';
  const showsBatches = !isProducts; // materials have batches: expiry, reconciliation
  const manyBranches = new Set(rows.map((r) => r.branch._id)).size > 1;

  // the levels in use, from the most urgent
  const levels = useMemo(() => {
    const seen = new Map();
    rows.forEach((r) => {
      if (!r.level) return;
      const k = r.level.name;
      const entry = seen.get(k) || { ...r.level, count: 0 };
      entry.count += 1;
      seen.set(k, entry);
    });
    return [...seen.values()].sort((a, b) => a.stockDays - b.stockDays);
  }, [rows]);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = rows.filter(
      (r) =>
        (!status || r.level?.name === status) &&
        (!term ||
          r.item.name.toLowerCase().includes(term) ||
          (r.item.category || '').toLowerCase().includes(term))
    );
    const days = (r) => (r.daysLeft === null ? Infinity : r.daysLeft);
    const time = (v, empty) => (v ? new Date(v).getTime() : empty);
    const by = {
      days: (a, b) => days(a) - days(b),
      name: () => 0,
      expiry: (a, b) =>
        time(a.nearestExpiry, Infinity) - time(b.nearestExpiry, Infinity),
      reconciled: (a, b) =>
        time(a.lastReconciledAt, 0) - time(b.lastReconciledAt, 0),
    }[sort];
    return [...filtered].sort(
      (a, b) =>
        by(a, b) ||
        a.item.name.localeCompare(b.item.name) ||
        a.branch.name.localeCompare(b.branch.name)
    );
  }, [rows, search, status, sort]);

  // insight and export for the page
  useEffect(() => {
    if (!shown) return;
    const alerting = rows.filter((r) => r.level?.alert);
    const out = rows.filter((r) => r.stock <= 0);
    const typeLabel = TYPES.find((t) => t.value === type)?.label;
    const branchNames = branchIds?.length
      ? shown.filters.branches
          .filter((b) => branchIds.includes(String(b._id)))
          .map((b) => b.name)
          .join(', ')
      : 'All branches';
    const insight = rows.length
      ? `${typeLabel}: ${rows.length} item${rows.length === 1 ? '' : 's'} across the selected branches. ${
          alerting.length
            ? `${alerting.length} ${alerting.length === 1 ? 'is' : 'are'} in a level that alerts${
                out.length ? `, ${out.length} with nothing left` : ''
              }.`
            : 'Nothing is in a level that alerts.'
        } Days left are worked out from the average daily use between ${rangeLabel(from, to)}.`
      : '';
    onLoaded({
      branches: shown.filters.branches,
      insight,
      export: rows.length
        ? {
            title: `Stock Levels (${typeLabel})`,
            fileName: `stock-levels_${type}_${from}_${to}`,
            metadata: {
              Report: 'Material Stock Levels',
              Showing: typeLabel,
              'Average use over': rangeLabel(from, to),
              Branches: branchNames,
              Stock: isProducts
                ? 'how many can be made from the stock now'
                : 'in stock now (prepared materials: made by conversions)',
              Generated: new Date().toLocaleString(),
            },
            data: list.map((r) => ({
              Item: capital(r.item.name),
              Type:
                r.type === 'raw'
                  ? 'Raw material'
                  : r.type === 'prepared'
                    ? 'Prepared material'
                    : 'Product',
              Category: r.item.category || '-',
              Branch: r.branch.name,
              Stock: r.stock,
              Unit: r.item.unit || '',
              'Used in period': r.used,
              'Average per day': r.perDay,
              'Days left': r.daysLeft === null ? 'Not used' : r.daysLeft,
              Status: r.level?.name || '-',
              ...(showsBatches
                ? {
                    'Soonest expiry': expiryText(r.nearestExpiry) || '-',
                    'Last reconciled': shortDate(r.lastReconciledAt) || 'Never',
                  }
                : {}),
            })),
          }
        : null,
    });
  }, [
    shown,
    rows,
    list,
    type,
    from,
    to,
    branchIds,
    onLoaded,
    isProducts,
    showsBatches,
  ]);

  const canEdit = Boolean(shown?.canEdit?.[kind]);
  const now = new Date();
  const branchesList = shown?.filters?.branches?.map((b) => ({
    _id: String(b._id),
    name: b.name,
  }));

  const columns = [
    {
      key: 'name',
      header: isProducts ? 'Product' : 'Material name',
      mobile: 'title',
      cell: (r) => (
        <span className="flex flex-col">
          <button
            type="button"
            onClick={() =>
              openDetail?.('material-stock-levels', {
                kind: 'stock',
                itemKind: r.kind,
                item: { _id: r.item._id, name: r.item.name },
                branch: r.branch,
              })
            }
            className="font-medium uppercase text-left text-brand-blue hover:underline"
            title="See its batches, use and conversions"
          >
            {r.item.name}
          </button>
          <span className="text-[11px] text-text-gray normal-case">
            {[r.type === 'prepared' ? 'Prepared' : null, r.item.category]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
      ),
    },
    ...(manyBranches
      ? [
          {
            key: 'branch',
            header: 'Branch',
            mobile: 'subtitle',
            cell: (r) => r.branch.name,
          },
        ]
      : []),
    {
      key: 'stock',
      header: isProducts ? 'Can make' : 'Stock level',
      align: 'center',
      cell: (r) => (
        <span className="flex flex-col items-center">
          <span className={r.stock <= 0 ? 'text-error font-semibold' : ''}>
            {qty(r.stock)} {r.item.unit}
          </span>
          {r.expired > 0 && (
            <span
              className="text-[11px] text-amber-700"
              title="Still counted in stock until it is recorded as waste"
            >
              {qty(r.expired)} may have expired
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'perDay',
      header: 'Average daily usage',
      align: 'center',
      cell: (r) =>
        r.perDay > 0 ? (
          `${qty(r.perDay)} ${r.item.unit}`
        ) : (
          <span className="text-text-gray">Not used</span>
        ),
    },
    {
      key: 'days',
      header: 'Estimated days left',
      align: 'center',
      cell: (r) =>
        r.daysLeft === null ? (
          <span className="text-text-gray">—</span>
        ) : (
          `${qty(r.daysLeft)} ${r.daysLeft === 1 ? 'day' : 'days'}`
        ),
    },
    ...(showsBatches
      ? [
          {
            key: 'expiry',
            header: 'Soonest expiry',
            align: 'center',
            cell: (r) => {
              if (!r.nearestExpiry)
                return <span className="text-text-gray">—</span>;
              const left = (new Date(r.nearestExpiry) - now) / DAY_MS;
              return (
                <span
                  className={
                    left < 0
                      ? 'text-error font-semibold'
                      : left <= SOON_DAYS
                        ? 'text-amber-700 font-semibold'
                        : ''
                  }
                >
                  {expiryText(r.nearestExpiry)}
                  {left < 0 && (
                    <span className="block text-[11px]">expired</span>
                  )}
                </span>
              );
            },
          },
          {
            key: 'reconciled',
            header: 'Last reconciled',
            align: 'center',
            cell: (r) =>
              r.lastReconciledAt ? (
                shortDate(r.lastReconciledAt)
              ) : (
                <span className="text-text-gray">Never</span>
              ),
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      align: 'center',
      mobile: 'badge',
      cell: (r) => (
        <button
          type="button"
          disabled={!canEdit}
          onClick={() =>
            setConfigure({
              kind: r.kind,
              item: { _id: r.item._id, name: r.item.name, unit: r.item.unit },
            })
          }
          title={
            canEdit
              ? `Set the levels for ${r.item.name}`
              : r.level?.measure === 'quantity'
                ? `${r.level?.name}: up to ${r.level?.quantity} ${r.item.unit} left`
                : `${r.level?.name}: up to ${r.level?.stockDays} days`
          }
          className="inline-flex items-center gap-1 disabled:cursor-default"
        >
          <LevelPill level={r.level} />
          {r.level?.alert && (
            <FaBell className="text-amber-600 text-xs" aria-label="Alerts" />
          )}
          {canEdit && <FaPen className="text-[10px] text-text-gray" />}
        </button>
      ),
    },
  ];

  if (detail?.kind === 'stock') {
    return (
      <StockItemDetail
        detail={detail}
        filters={filters}
        onBack={goBack}
        openDetail={openDetail}
      />
    );
  }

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

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-black">
              {isProducts ? 'Product Stock Level' : 'Material Stock Level'}
            </h2>
            <p className="text-xs text-text-gray">
              Average daily usage over {rangeLabel(from, to)}
              {isProducts
                ? '. Stock is how many can be made from the materials in stock now.'
                : '.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setStatus('');
              }}
              aria-label="What to show"
              className="h-9 rounded-md border border-brand-green bg-brand-green text-white text-sm px-2"
            >
              {TYPES.map((t) => (
                <option
                  key={t.value}
                  value={t.value}
                  className="text-text-black bg-white"
                >
                  {t.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setConfigure({ kind, item: null })}
              className="h-9 px-3 rounded-md bg-brand-blue text-white text-sm flex items-center gap-2 hover:bg-blue-shadow5"
            >
              <FaSlidersH /> Configure status levels
            </button>
            {canEdit && shown?.rows?.length > 0 && (
              <button
                type="button"
                onClick={() => setBulkLevels(true)}
                title="Set the levels of many items from a spreadsheet, by days of stock or by quantity left"
                className="h-9 px-3 rounded-md border border-gray-border text-text-black text-sm hover:bg-gray-shadow10"
              >
                Bulk set levels
              </button>
            )}
          </div>
        </div>

        {/* the levels in use: click to show only one */}
        {levels.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {levels.map((l) => (
              <button
                key={l.name}
                type="button"
                onClick={() => setStatus(status === l.name ? '' : l.name)}
                aria-pressed={status === l.name}
                className={`flex items-center gap-2 rounded-lg border px-2 py-1 text-sm ${
                  status === l.name
                    ? 'border-text-black bg-gray-shadow10'
                    : 'border-gray-border'
                }`}
              >
                <LevelPill level={l} className="min-w-0 px-2" />
                <span className="font-semibold">{l.count}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <label className="relative flex-1">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-gray text-xs" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${isProducts ? 'products' : 'materials'} or categories`}
              aria-label="Search"
              className="h-9 w-full rounded-md border border-gray-border pl-8 pr-3 text-sm"
            />
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Status"
            className="h-9 rounded-md border border-gray-border px-2 text-sm"
          >
            <option value="">All statuses</option>
            {levels.map((l) => (
              <option key={l.name} value={l.name}>
                {l.name}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort by"
            className="h-9 rounded-md border border-gray-border px-2 text-sm"
          >
            {SORTS.filter(
              (s) => showsBatches || !['expiry', 'reconciled'].includes(s.value)
            ).map((s) => (
              <option key={s.value} value={s.value}>
                Sort: {s.label}
              </option>
            ))}
          </select>
        </div>

        {notice && <p className="text-sm text-green-800">{notice}</p>}

        {loading && !shown ? (
          <Spinner />
        ) : (
          <div className={loading ? 'opacity-60 pointer-events-none' : ''}>
            <ResponsiveTable
              className="w-full"
              align="left"
              rows={list}
              getRowKey={(r) => `${r.item._id}:${r.branch._id}`}
              maxHeightClass="md:max-h-[60vh]"
              columns={columns}
              emptyMessage={
                rows.length
                  ? 'Nothing matches the search or status.'
                  : isProducts
                    ? 'No products sold at these branches yet.'
                    : 'No materials stocked or used at these branches yet.'
              }
            />
          </div>
        )}
      </section>

      {bulkLevels && (
        <BulkUpdate
          kind={`${kind}-levels`}
          title={`Bulk set ${isProducts ? 'product' : 'material'} stock levels`}
          noun={isProducts ? 'product' : 'material'}
          items={[
            ...new Map(
              (shown?.rows || []).map((r) => [
                r.item._id,
                {
                  _id: r.item._id,
                  name: r.item.name,
                  category: r.item.category || '',
                },
              ])
            ).values(),
          ]}
          onClose={() => setBulkLevels(false)}
          onSaved={() => setAttempt((n) => n + 1)}
        />
      )}
      {configure && (
        <StockLevelsModal
          kind={configure.kind}
          item={configure.item}
          branches={branchesList || []}
          onClose={() => setConfigure(null)}
          onSaved={(message) => {
            setNotice(message);
            setAttempt((n) => n + 1);
          }}
        />
      )}
    </div>
  );
};

export default MaterialStockLevels;
