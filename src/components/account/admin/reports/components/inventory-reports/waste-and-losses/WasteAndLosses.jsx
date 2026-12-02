'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaTrashAlt } from 'react-icons/fa';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { fetchWasteReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import BranchMultiSelect from '../../commons/BranchMultiSelect';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';
import WasteDetail from './WasteDetail';

/*
  "Waste and Losses" tab: stock lost in the period, from production (the wasted part of conversion
  ingredients) and from waste entries (expired, spoiled, damaged, theft / missing, other; recorded at
  the sales point or by managers). Totals count approved waste; entries still waiting for a manager
  are listed and counted apart. A production row opens its conversion; an entry opens in full (and
  can be approved or rejected there while it waits).
*/
const STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'approved', label: 'Approved' },
  { value: 'pending', label: 'Waiting for approval' },
  { value: 'rejected', label: 'Rejected' },
];
const STATUS_STYLE = {
  approved: 'text-green-700',
  pending: 'text-amber-700',
  rejected: 'text-error',
};
const when = (value) =>
  new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const qty = (n) => formatCount(n);
const pct = (n) =>
  n == null
    ? '—'
    : `${Number(n).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
// One colour per reason on the per-day chart; the total and % of sales get their own.
const REASON_COLORS = {
  production: '#7C3AED',
  expired: '#D97706',
  spoiled: '#059669',
  damaged: '#2563EB',
  theft: '#DB2777',
  other: '#6B7280',
};
const TOTAL_COLOR = '#B91C1C';
const PCT_COLOR = '#0F172A';
const dayLabel = (date) =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
const capital = (text = '') => text.charAt(0).toUpperCase() + text.slice(1);

const WasteAndLosses = ({
  filters,
  onLoaded,
  detail = null,
  openDetail,
  goBack,
}) => {
  const { from, to, branchIds } = filters;
  const [reasons, setReasons] = useState([]);
  const [status, setStatus] = useState('');
  const requestKey = JSON.stringify({ from, to, branchIds, reasons, status });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    const body = JSON.parse(requestKey);
    fetchWasteReportService({ ...body, status: body.status || null }).then(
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

  const money = useCallback(
    (value) => formatMoney(value, data?.currency),
    [data?.currency]
  );
  const rows = useMemo(() => data?.rows || [], [data]);
  const manyBranches = new Set(rows.map((r) => r.branch._id)).size > 1;

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const top = data.byReason[0];
    const material = data.byMaterial[0];
    const insight = t.count
      ? `${money(t.cost)} of stock was lost between ${rangeLabel(from, to)}, in ${t.count} record${t.count === 1 ? '' : 's'}.${
          top
            ? ` The biggest cause: ${top.label.toLowerCase()} (${money(top.cost)}).`
            : ''
        }${material ? ` Most lost: ${capital(material.material.name)} (${money(material.cost)}).` : ''}${
          t.pendingCount
            ? ` ${t.pendingCount} more ${t.pendingCount === 1 ? 'is' : 'are'} waiting for a manager's approval.`
            : ''
        }`
      : '';
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: rows.length
        ? {
            title: 'Waste and Losses',
            fileName: `waste-and-losses_${from}_${to}`,
            metadata: {
              Report: 'Waste and Losses',
              Period: rangeLabel(from, to),
              Cost: 'what the wasted stock cost (its batches); waste entries once approved',
              Generated: new Date().toLocaleString(),
            },
            data: rows.map((r) => ({
              When: when(r.date),
              Branch: r.branch.name,
              Material: capital(r.material.name),
              Quantity: r.quantity,
              Unit: r.material.unit,
              Reason: r.reasonLabel,
              Note: r.note,
              Cost: r.cost,
              Status: r.status,
              'Recorded by': r.recordedBy,
              'Approved by': r.approvedBy || '',
            })),
            totals: {
              When: 'Total (approved)',
              Branch: '',
              Material: '',
              Quantity: '',
              Unit: '',
              Reason: '',
              Note: '',
              Cost: data.totals.cost,
              Status: '',
              'Recorded by': '',
              'Approved by': '',
            },
          }
        : null,
    });
  }, [data, rows, from, to, money, onLoaded]);

  if (detail?.kind === 'waste') {
    return (
      <WasteDetail id={detail.id} onBack={goBack} openDetail={openDetail} />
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
  if (!data) return <Spinner />;

  const t = data.totals;
  const open = (r) =>
    r.kind === 'production'
      ? openDetail?.('material-conversions', { kind: 'conversion', id: r._id })
      : openDetail?.('waste-and-losses', { kind: 'waste', id: r._id });

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      <section className="flex flex-wrap justify-center gap-3">
        <KpiCard
          title="Lost"
          value={money(t.cost)}
          subText={`${t.count} approved record${t.count === 1 ? '' : 's'}`}
          color={t.cost > 0 ? 'bg-error' : 'bg-brand-green'}
        />
        <KpiCard
          title="Biggest cause"
          value={data.byReason[0]?.label || '—'}
          subText={data.byReason[0] ? money(data.byReason[0].cost) : ''}
          color="bg-amber-600"
        />
        <KpiCard
          title="Of sales"
          value={pct(t.percentOfSales)}
          subText={
            t.sales > 0
              ? `lost against ${money(t.sales)} sold`
              : 'no sales in this period'
          }
          color="bg-error"
        />
        <KpiCard
          title="Waiting for approval"
          value={qty(t.pendingCount)}
          subText="not counted until approved"
          color="bg-brand-blue"
        />
      </section>

      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <h2 className="text-lg font-semibold text-text-black flex items-center gap-2">
            <FaTrashAlt className="text-error" /> Waste and Losses
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <BranchMultiSelect
              branches={data.reasons.map((r) => ({
                _id: r.value,
                name: r.label,
              }))}
              value={reasons}
              onChange={setReasons}
              allLabel="All reasons"
              noun="reason"
              plural="reasons"
              Icon={FaTrashAlt}
              align="right"
            />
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
          </div>
        </div>

        {data.byReason.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {data.byReason.map((r) => (
              <span
                key={r.reason}
                className="rounded-lg border border-gray-border px-3 py-1 text-xs"
              >
                <span className="font-semibold">{r.label}</span> {money(r.cost)}{' '}
                · {r.count}×
              </span>
            ))}
          </div>
        )}

        {data.daily.length > 1 && (
          <div className="flex flex-col gap-1">
            <p className="text-xs text-text-gray">
              Cost lost per day, by reason (left), and as a % of that day&apos;s
              sales (right, dashed)
            </p>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={data.daily}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={dayLabel}
                    tick={{ fontSize: 11 }}
                    minTickGap={16}
                  />
                  <YAxis
                    yAxisId="cost"
                    tick={{ fontSize: 11 }}
                    width={56}
                    tickFormatter={(v) => qty(v)}
                  />
                  <YAxis
                    yAxisId="pct"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                    width={40}
                    tickFormatter={(v) => `${v}%`}
                  />
                  <Tooltip
                    labelFormatter={dayLabel}
                    formatter={(v, name, item) =>
                      item.dataKey === 'percentOfSales' ? pct(v) : money(v)
                    }
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {data.reasons.map((r) => (
                    <Line
                      key={r.value}
                      yAxisId="cost"
                      type="monotone"
                      dataKey={r.value}
                      name={r.label}
                      stroke={REASON_COLORS[r.value] || '#6B7280'}
                      strokeWidth={1.5}
                      dot={false}
                    />
                  ))}
                  <Line
                    yAxisId="cost"
                    type="monotone"
                    dataKey="total"
                    name="Total"
                    stroke={TOTAL_COLOR}
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    yAxisId="pct"
                    type="monotone"
                    dataKey="percentOfSales"
                    name="% of sales"
                    stroke={PCT_COLOR}
                    strokeWidth={1.5}
                    strokeDasharray="5 4"
                    dot={false}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {data.truncated && (
          <p className="text-xs text-amber-700">
            Showing the latest 3,000 entries. Choose a shorter period to see
            them all.
          </p>
        )}

        <div className={loading ? 'opacity-60 pointer-events-none' : ''}>
          <ResponsiveTable
            align="left"
            rows={rows}
            getRowKey={(r) => `${r.kind}:${r._id}:${r.material._id}`}
            onRowClick={open}
            maxHeightClass="md:max-h-[60vh]"
            emptyMessage="No waste in this period."
            columns={[
              {
                key: 'when',
                header: 'When',
                mobile: 'subtitle',
                cell: (r) => (
                  <span className="whitespace-nowrap">{when(r.date)}</span>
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
                key: 'what',
                header: 'Lost',
                mobile: 'title',
                cell: (r) => (
                  <span className="font-medium">
                    {qty(r.quantity)} {r.material.unit}{' '}
                    <span className="uppercase">{r.material.name}</span>
                  </span>
                ),
              },
              {
                key: 'reason',
                header: 'Why',
                cell: (r) => (
                  <span className="text-sm">
                    {r.reasonLabel}
                    {r.note && (
                      <span className="block text-[11px] text-text-gray">
                        {r.note}
                      </span>
                    )}
                  </span>
                ),
              },
              {
                key: 'cost',
                header: 'Cost',
                align: 'right',
                cell: (r) =>
                  r.status === 'approved' ? (
                    <span className="text-error whitespace-nowrap">
                      {money(r.cost)}
                    </span>
                  ) : (
                    <span className="text-text-gray">—</span>
                  ),
              },
              {
                key: 'status',
                header: 'Status',
                mobile: 'badge',
                cell: (r) => (
                  <span className={`text-xs ${STATUS_STYLE[r.status] || ''}`}>
                    {r.status === 'pending' ? 'Waiting' : capital(r.status)}
                  </span>
                ),
              },
              {
                key: 'people',
                header: 'Recorded / approved by',
                cell: (r) => (
                  <span className="text-xs">
                    {r.recordedBy || '—'}
                    {r.approvedBy && (
                      <span className="block text-text-gray">
                        approved by {r.approvedBy}
                      </span>
                    )}
                  </span>
                ),
              },
            ]}
          />
        </div>
      </section>
    </div>
  );
};

export default WasteAndLosses;
