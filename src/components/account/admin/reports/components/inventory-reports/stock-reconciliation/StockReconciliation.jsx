'use client';
import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  FaBoxOpen,
  FaChevronDown,
  FaChevronUp,
  FaClipboardCheck,
  FaPlus,
  FaWarehouse,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { getUserBranchesService } from '@/services/branchServices';
import { fetchStockTakesService } from '@/services/stockTakeServices';
import { fetchStockReconciliationReportService } from '@/services/reportServices';
import { useAccountArea } from '@/utilities/accountArea';
import { formatMoney, rangeLabel } from '../../../reportFormat';
import StorageAreas from './StorageAreas';
import CountLists from './CountLists';
import CountSchedule from './CountSchedule';
import VarianceLimit from './VarianceLimit';
import StartStockTake from './StartStockTake';
import {
  BranchAccuracy,
  Flagged,
  MaterialVariances,
  ReconciliationKpis,
  ScheduleStatus,
} from './ReconciliationReport';

/*
  "Stock Reconciliation" tab: stock takes (counting what is physically in a branch, bulk in the
  stores and WIP at the work stations, against the system), newest first. Start one, open one to
  count, and set up what makes counting quick: storage areas, count lists and the count schedule
  (here), and pack sizes (on materials).
  Open one that has finished counting to review it against the system and post it.
  The report (ReconciliationReport): what the stock takes posted in the period (by when they
  started) found: accuracy, lost and found, by material and branch, reasons and items to
  investigate; and whether each branch counts as often as scheduled (now).
*/
export const STOCK_TAKE_PATH = '/pages/account/admin/stock-take';
export const STATUS = {
  counting: { label: 'Counting', className: 'text-brand-blue' },
  review: { label: 'Counted, to review', className: 'text-amber-700' },
  posted: { label: 'Posted', className: 'text-green-700' },
  cancelled: { label: 'Cancelled', className: 'text-text-gray' },
};
const SCOPE_LABEL = {
  all: 'Everything',
  categories: 'Categories',
  areas: 'Storage areas',
  materials: 'Chosen materials',
  list: 'Count list',
};
const STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'counting', label: 'Counting' },
  { value: 'review', label: 'Counted, to review' },
  { value: 'posted', label: 'Posted' },
  { value: 'cancelled', label: 'Cancelled' },
];
const when = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

const StockReconciliation = ({ filters, onLoaded, openDetail }) => {
  const router = useRouter();
  const { to } = useAccountArea();
  const [branches, setBranches] = useState(null);
  const [status, setStatus] = useState('');
  const [version, setVersion] = useState(0);
  const [list, setList] = useState({ key: null, rows: null, error: null });
  const [starting, setStarting] = useState(false);
  const [showAreas, setShowAreas] = useState(false);
  const [areaBranch, setAreaBranch] = useState('');
  const [report, setReport] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    let live = true;
    getUserBranchesService().then((response) => {
      if (!live) return;
      const items = (response.data || []).map((b) => ({
        _id: b._id,
        name: b.name,
      }));
      setBranches(items);
    });
    return () => {
      live = false;
    };
  }, []);

  // the branch filter above: one branch narrows the list on the server, several here
  const chosen = filters.branchIds || [];
  const key = JSON.stringify({ chosen, status, version });
  useEffect(() => {
    let live = true;
    const wanted = JSON.parse(key);
    fetchStockTakesService({
      branch: wanted.chosen.length === 1 ? wanted.chosen[0] : undefined,
      status: wanted.status || undefined,
    }).then((response) => {
      if (live) {
        setList({
          key,
          rows: response.data || [],
          error: response.error || null,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [key]);

  // the report: the period and branches above (the version: after a stock take is started)
  const { from, to: until } = filters;
  const reportKey = JSON.stringify({ from, until, chosen, version });
  useEffect(() => {
    let live = true;
    const wanted = JSON.parse(reportKey);
    fetchStockReconciliationReportService({
      from: wanted.from,
      to: wanted.until,
      branchIds: wanted.chosen,
    }).then((response) => {
      if (live) {
        setReport((prev) => ({
          key: reportKey,
          data: response.data || prev.data,
          error: response.error || null,
        }));
      }
    });
    return () => {
      live = false;
    };
  }, [reportKey]);
  const data = report.data;
  const money = useCallback(
    (value) => formatMoney(value, data?.currency),
    [data?.currency]
  );

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const worst = data.byMaterial.find((m) => m.value < 0);
    const insight = t.counted
      ? `Between ${rangeLabel(from, until)}, ${t.takes} stock take${t.takes === 1 ? '' : 's'} counted ${t.counted} item${t.counted === 1 ? '' : 's'}: ${t.accuracy}% were within the variance limit. ${money(Math.abs(t.short))} of stock was found short and ${money(t.over)} extra.${
          worst
            ? ` Most lost: ${worst.material.name.toUpperCase()} (${money(Math.abs(worst.value))}).`
            : ''
        }${data.overdue ? ` ${data.overdue} scheduled count${data.overdue === 1 ? ' is' : 's are'} overdue.` : ''}`
      : data.overdue
        ? `${data.overdue} scheduled count${data.overdue === 1 ? ' is' : 's are'} overdue.`
        : '';
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: data.byMaterial.length
        ? {
            title: 'Stock Reconciliation',
            fileName: `stock-reconciliation_${from}_${until}`,
            metadata: {
              Report: 'Stock Reconciliation',
              Period: rangeLabel(from, until),
              Accuracy: `${t.accuracy}% of ${t.counted} counted within the variance limit`,
              Value: 'what the difference was worth at batch cost when posted',
              Generated: new Date().toLocaleString(),
            },
            data: data.byMaterial.map((m) => ({
              Material: m.material.name.toUpperCase(),
              Branch: m.branch.name,
              Counted: m.counts,
              Short: m.short,
              Over: m.over,
              Matched: m.matched,
              Variance: m.variance,
              Unit: m.material.unit,
              'Worst %': m.worstPercent,
              Value: m.value,
              'Last reason': m.lastReason,
            })),
            totals: {
              Material: 'Total',
              Branch: '',
              Counted: t.counted,
              Short: '',
              Over: '',
              Matched: t.matched,
              Variance: '',
              Unit: '',
              'Worst %': '',
              Value: t.net,
              'Last reason': '',
            },
          }
        : null,
    });
  }, [data, from, until, money, onLoaded]);

  if (!branches) return <Spinner />;
  if (!branches.length) {
    return (
      <p className="m-4 text-sm text-text-gray">
        You have no branches to count.
      </p>
    );
  }

  const open = (id) => router.push(to(`${STOCK_TAKE_PATH}?id=${id}`));
  const rows = (list.rows || []).filter(
    (r) => chosen.length < 2 || chosen.includes(String(r.branch._id))
  );
  const manyBranches = branches.length > 1;
  const openStock = (r) =>
    openDetail?.('material-stock-levels', {
      kind: 'stock',
      itemKind: 'material',
      item: { _id: r.material._id, name: r.material.name },
      branch: r.branch,
    });
  const areasFor =
    branches.find((b) => b._id === areaBranch)?._id ||
    branches.find((b) => b._id === chosen[0])?._id ||
    branches[0]._id;

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      {report.error && !data && (
        <p className="text-sm text-error">{report.error}</p>
      )}
      {data && (
        <div
          className={`flex flex-col gap-3 ${report.key !== reportKey ? 'opacity-60' : ''}`}
        >
          <ReconciliationKpis data={data} money={money} />
          <ScheduleStatus
            schedule={data.schedule}
            manyBranches={manyBranches}
            openTake={open}
          />
        </div>
      )}
      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-black flex items-center gap-2">
              <FaClipboardCheck className="text-brand-blue" /> Stock takes
            </h2>
            <p className="text-xs text-text-gray">
              Count what is physically in a branch, review it against the
              system, and post it to correct the stock.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              aria-label="Status"
              className="h-9 rounded-md border border-gray-border px-2 text-sm"
            >
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setStarting(true)}
              className="h-9 px-4 rounded-md bg-brand-green text-white text-sm flex items-center gap-2"
            >
              <FaPlus /> Start a stock take
            </button>
          </div>
        </div>

        {list.error && <p className="text-sm text-error">{list.error}</p>}
        <div className={list.key !== key ? 'opacity-60' : ''}>
          {list.rows === null ? (
            <Spinner />
          ) : (
            <ResponsiveTable
              align="left"
              rows={rows}
              getRowKey={(r) => r._id}
              onRowClick={(r) => open(r._id)}
              emptyMessage="No stock takes yet. Start one to count a branch."
              columns={[
                {
                  key: 'number',
                  header: 'Stock take',
                  mobile: 'title',
                  cell: (r) => (
                    <span className="font-medium">
                      {r.number}
                      <span className="block text-[11px] font-normal text-text-gray">
                        {r.kind === 'spot' ? 'Spot check' : 'Full count'} ·{' '}
                        {r.scopeType === 'list' && r.listName
                          ? r.listName
                          : SCOPE_LABEL[r.scopeType] || ''}
                        {r.blind ? ' · blind' : ''}
                      </span>
                    </span>
                  ),
                },
                ...(manyBranches
                  ? [
                      {
                        key: 'branch',
                        header: 'Branch',
                        cell: (r) => r.branch.name,
                      },
                    ]
                  : []),
                {
                  key: 'started',
                  header: 'Started',
                  mobile: 'subtitle',
                  cell: (r) => (
                    <span className="text-sm">
                      {when(r.startedAt)}
                      <span className="block text-[11px] text-text-gray">
                        by {r.startedBy?.name || '—'}
                      </span>
                    </span>
                  ),
                },
                {
                  key: 'counted',
                  header: 'Counted',
                  align: 'right',
                  cell: (r) =>
                    `${r.countedMaterials} material${r.countedMaterials === 1 ? '' : 's'}`,
                },
                {
                  key: 'status',
                  header: 'Status',
                  mobile: 'badge',
                  cell: (r) => (
                    <span
                      className={`text-xs font-semibold ${STATUS[r.status]?.className || ''}`}
                    >
                      {STATUS[r.status]?.label || r.status}
                    </span>
                  ),
                },
                {
                  key: 'result',
                  header: 'Result',
                  align: 'right',
                  cell: (r) =>
                    r.status !== 'posted' || !r.totals ? (
                      <span className="text-text-gray">—</span>
                    ) : r.totals.changed ? (
                      <span className="text-xs whitespace-nowrap">
                        {r.totals.changed} corrected
                        <span
                          className={`block font-semibold ${r.totals.net < 0 ? 'text-error' : 'text-amber-700'}`}
                        >
                          {r.totals.net < 0 ? '−' : '+'}
                          {money(Math.abs(r.totals.net))}
                        </span>
                      </span>
                    ) : (
                      <span className="text-xs text-green-700">
                        All matched
                      </span>
                    ),
                },
              ]}
            />
          )}
        </div>
      </section>

      {data && (
        <div
          className={`flex flex-col gap-3 ${report.key !== reportKey ? 'opacity-60' : ''}`}
        >
          <MaterialVariances
            rows={data.byMaterial}
            manyBranches={manyBranches}
            money={money}
            openStock={openStock}
          />
          <Flagged
            rows={data.flagged}
            manyBranches={manyBranches}
            money={money}
            openTake={open}
          />
          <BranchAccuracy rows={data.byBranch} money={money} />
          {data.truncated && (
            <p className="text-xs text-amber-700">
              Showing the latest 500 stock takes. Choose a shorter period to see
              them all.
            </p>
          )}
        </div>
      )}

      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setShowAreas((v) => !v)}
          aria-expanded={showAreas}
          className="flex items-center justify-between gap-2 text-left"
        >
          <span>
            <span className="font-semibold text-text-black flex items-center gap-2">
              <FaWarehouse className="text-brand-blue" /> Set up for quick
              counting
            </span>
            <span className="block text-xs text-text-gray">
              Storage areas (the places stock is kept, in walk order), count
              lists (items counted together, e.g. daily), how often to count,
              pack sizes and the variance limit.
            </span>
          </span>
          {showAreas ? <FaChevronUp /> : <FaChevronDown />}
        </button>
        {showAreas && (
          <>
            <p className="text-xs text-text-gray flex items-start gap-2">
              <FaBoxOpen className="mt-0.5 text-brand-blue shrink-0" />
              Pack sizes (e.g. &quot;Box of 120&quot;, with the box&apos;s
              barcode) are set on each material: Materials, open a material.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text-black">
                Storage areas
              </h3>
              {manyBranches && (
                <select
                  value={areasFor}
                  onChange={(e) => setAreaBranch(e.target.value)}
                  aria-label="Branch"
                  className="h-9 rounded-md border border-gray-border px-2 text-sm"
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <StorageAreas key={areasFor} branch={areasFor} />
            <h3 className="text-sm font-semibold text-text-black border-t border-gray-border pt-3">
              Count lists
              <span className="block text-xs font-normal text-text-gray">
                Items you count together, e.g. &quot;Daily count&quot;. Pick a
                list when starting a stock take instead of choosing the
                materials each time.
              </span>
            </h3>
            <CountLists key={`lists-${areasFor}`} branch={areasFor} />
            <h3 className="text-sm font-semibold text-text-black border-t border-gray-border pt-3">
              Count schedule
              <span className="block text-xs font-normal text-text-gray">
                How often this branch counts everything, or a count list. A
                count not done by its day shows as overdue here and on the
                dashboard.
              </span>
            </h3>
            <CountSchedule
              key={`schedule-${areasFor}`}
              branch={areasFor}
              onChanged={() => setVersion((v) => v + 1)}
            />
            <h3 className="text-sm font-semibold text-text-black border-t border-gray-border pt-3">
              Variance limit
              <span className="block text-xs font-normal text-text-gray">
                For every branch.
              </span>
            </h3>
            <VarianceLimit />
          </>
        )}
      </section>

      {starting && (
        <StartStockTake
          branches={branches}
          branch={chosen.length === 1 ? chosen[0] : undefined}
          onClose={() => setStarting(false)}
          onStarted={(take) => {
            setStarting(false);
            setVersion((v) => v + 1);
            open(take._id);
          }}
          onOpenExisting={open}
        />
      )}
    </div>
  );
};

export default StockReconciliation;
