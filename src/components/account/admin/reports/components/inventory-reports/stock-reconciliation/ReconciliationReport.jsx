'use client';
import React, { useState } from 'react';
import {
  FaBalanceScale,
  FaCalendarCheck,
  FaFlag,
  FaStore,
} from 'react-icons/fa';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import KpiCard from '../../commons/KpiCard';
import { formatCount } from '../../../reportFormat';
import { StateChip, scheduleNote } from './CountSchedule';

/*
  The report half of the Stock Reconciliation tab (server: stockReconciliationReport): what the
  stock takes posted in the period found.
    - headline: accuracy (counted items within the variance limit), lost, found, overdue counts
    - count schedule: each branch's schedules, overdue first
    - materials: per material and branch, most lost first (opens its stock drill-in)
    - flagged: over the limit, with a reason, or marked to investigate (opens the stock take)
    - by branch, when there are several
  data: the report; money: formats an amount; openTake(id); openStock(row)
*/
const SHOWN = 10;
const qty = (n) => formatCount(n);
const signed = (n) =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatCount(Math.abs(n))}`;
const pct = (n) =>
  n == null
    ? '—'
    : `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const tone = (n) =>
  n < 0 ? 'text-error' : n > 0 ? 'text-amber-700' : 'text-green-700';
const when = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const Card = ({ icon: Icon, title, note, children }) => (
  <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-3">
    <div>
      <h2 className="text-lg font-semibold text-text-black flex items-center gap-2">
        <Icon className="text-brand-blue" /> {title}
      </h2>
      {note && <p className="text-xs text-text-gray">{note}</p>}
    </div>
    {children}
  </section>
);

const More = ({ total, open, onToggle }) =>
  total > SHOWN ? (
    <button
      type="button"
      onClick={onToggle}
      className="self-start text-sm text-brand-blue hover:underline"
    >
      {open ? 'Show fewer' : `Show all ${total}`}
    </button>
  ) : null;

export const ReconciliationKpis = ({ data, money }) => {
  const t = data.totals;
  return (
    <section className="flex flex-wrap justify-center gap-3">
      <KpiCard
        title="Accuracy"
        value={t.accuracy == null ? '—' : `${qty(t.accuracy)}%`}
        subText={
          t.counted
            ? `${t.withinLimit} of ${t.counted} counted within the limit · ${t.matched} exact`
            : 'no stock takes posted in this period'
        }
        color={
          t.accuracy == null || t.accuracy >= 95
            ? 'bg-brand-green'
            : t.accuracy >= 80
              ? 'bg-amber-600'
              : 'bg-error'
        }
      />
      <KpiCard
        title="Lost (short)"
        value={money(Math.abs(t.short))}
        subText={`net ${t.net < 0 ? '−' : ''}${money(Math.abs(t.net))} after ${money(t.over)} found`}
        color={t.short < 0 ? 'bg-error' : 'bg-brand-green'}
      />
      <KpiCard
        title="Stock takes posted"
        value={qty(t.takes)}
        subText={`${t.investigate} item${t.investigate === 1 ? '' : 's'} marked to investigate`}
        color="bg-brand-blue"
      />
      <KpiCard
        title="Counts overdue"
        value={qty(data.overdue)}
        subText={
          data.schedule.length
            ? `of ${data.schedule.length} scheduled`
            : 'no count schedule set'
        }
        color={data.overdue ? 'bg-error' : 'bg-brand-green'}
      />
    </section>
  );
};

export const ScheduleStatus = ({ schedule, manyBranches, openTake }) =>
  schedule.length === 0 ? null : (
    <Card
      icon={FaCalendarCheck}
      title="Count schedule"
      note="Whether each branch is counting as often as planned (set in the setup below). Now, whatever the period."
    >
      <ul className="flex flex-col divide-y divide-gray-border rounded-md border border-gray-border">
        {schedule.map((s) => (
          <li
            key={s._id}
            className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm"
          >
            <span className="min-w-0 flex-1">
              <span className="font-medium">
                {manyBranches ? `${s.branch.name} · ` : ''}
                {s.what}
              </span>{' '}
              <span className="text-text-gray">· {s.every}</span>
              <span className="block text-xs text-text-gray">
                {scheduleNote(s)}
                {s.lastStockTake && (
                  <>
                    {' · last '}
                    <button
                      type="button"
                      onClick={() => openTake(s.lastStockTake._id)}
                      className="text-brand-blue hover:underline"
                    >
                      {s.lastStockTake.number}
                    </button>{' '}
                    {when(s.lastCountedAt)}
                  </>
                )}
              </span>
            </span>
            <StateChip state={s.state} />
          </li>
        ))}
      </ul>
    </Card>
  );

export const MaterialVariances = ({ rows, manyBranches, money, openStock }) => {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <Card
      icon={FaBalanceScale}
      title="Variance by material"
      note="Every count of each material in the period added up, most lost first. Open one to see its stock and movements."
    >
      <ResponsiveTable
        align="left"
        rows={all ? rows : rows.slice(0, SHOWN)}
        getRowKey={(r) => `${r.material._id}|${r.branch._id}`}
        onRowClick={openStock}
        columns={[
          {
            key: 'material',
            header: 'Material',
            mobile: 'title',
            cell: (r) => (
              <span className="font-medium uppercase">
                {r.material.name}
                {r.lastReason && (
                  <span className="block text-[11px] font-normal normal-case text-text-gray">
                    Last reason: {r.lastReason}
                  </span>
                )}
              </span>
            ),
          },
          ...(manyBranches
            ? [{ key: 'branch', header: 'Branch', cell: (r) => r.branch.name }]
            : []),
          {
            key: 'counts',
            header: 'Counted',
            align: 'right',
            mobile: 'subtitle',
            cell: (r) => (
              <span className="text-sm whitespace-nowrap">
                {r.counts}×
                <span className="block text-[11px] text-text-gray">
                  {[
                    r.short && `${r.short} short`,
                    r.over && `${r.over} over`,
                    r.matched && `${r.matched} matched`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
            ),
          },
          {
            key: 'variance',
            header: 'Variance',
            align: 'right',
            cell: (r) => (
              <span className={`whitespace-nowrap ${tone(r.variance)}`}>
                {signed(r.variance)} {r.material.unit}
                <span className="block text-[11px] text-text-gray">
                  worst {pct(r.worstPercent)}
                </span>
              </span>
            ),
          },
          {
            key: 'value',
            header: 'Value',
            align: 'right',
            mobile: 'badge',
            cell: (r) => (
              <span
                className={`font-semibold whitespace-nowrap ${tone(r.value)}`}
              >
                {r.value < 0 ? '−' : r.value > 0 ? '+' : ''}
                {money(Math.abs(r.value))}
              </span>
            ),
          },
        ]}
      />
      <More total={rows.length} open={all} onToggle={() => setAll((v) => !v)} />
    </Card>
  );
};

export const Flagged = ({ rows, manyBranches, money, openTake }) => {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  return (
    <Card
      icon={FaFlag}
      title="Reasons and items to investigate"
      note="Counts over the variance limit, given a reason, or marked to investigate. Open one to see its stock take."
    >
      <ResponsiveTable
        align="left"
        rows={all ? rows : rows.slice(0, SHOWN)}
        getRowKey={(r) => `${r.stockTake._id}|${r.material._id}`}
        onRowClick={(r) => openTake(r.stockTake._id)}
        columns={[
          {
            key: 'material',
            header: 'Material',
            mobile: 'title',
            cell: (r) => (
              <span className="font-medium uppercase">
                {r.material.name}
                <span className="block text-[11px] font-normal normal-case text-text-gray">
                  {r.stockTake.number}
                  {manyBranches ? ` · ${r.branch.name}` : ''} ·{' '}
                  {when(r.countedAt)}
                </span>
              </span>
            ),
          },
          {
            key: 'variance',
            header: 'Variance',
            align: 'right',
            mobile: 'badge',
            cell: (r) => (
              <span className={`whitespace-nowrap ${tone(r.variance)}`}>
                {signed(r.variance)} {r.material.unit} ({pct(r.percent)})
                <span className="block text-[11px]">
                  {r.value ? money(Math.abs(r.value)) : ''}
                </span>
              </span>
            ),
          },
          {
            key: 'reason',
            header: 'Reason',
            mobile: 'subtitle',
            cell: (r) => (
              <span className="text-sm">
                {r.reason || (
                  <span className="text-text-gray">No reason given</span>
                )}
                <span className="flex flex-wrap gap-1 mt-0.5">
                  {r.overLimit && (
                    <span className="rounded-full bg-red-100 text-red-800 px-2 text-[10px] font-semibold">
                      Over the limit
                    </span>
                  )}
                  {r.investigate && (
                    <span className="rounded-full bg-amber-100 text-amber-800 px-2 text-[10px] font-semibold flex items-center gap-1">
                      <FaFlag /> Investigate
                    </span>
                  )}
                </span>
              </span>
            ),
          },
        ]}
      />
      <More total={rows.length} open={all} onToggle={() => setAll((v) => !v)} />
    </Card>
  );
};

export const BranchAccuracy = ({ rows, money }) =>
  rows.length < 2 ? null : (
    <Card
      icon={FaStore}
      title="By branch"
      note="How close each branch's counts were to the system, and what they lost or found."
    >
      <ResponsiveTable
        align="left"
        rows={rows}
        getRowKey={(r) => r.branch._id}
        columns={[
          {
            key: 'branch',
            header: 'Branch',
            mobile: 'title',
            cell: (r) => <span className="font-medium">{r.branch.name}</span>,
          },
          {
            key: 'takes',
            header: 'Stock takes',
            align: 'right',
            mobile: 'subtitle',
            cell: (r) => (
              <span className="text-sm">
                {r.takes} · last {when(r.lastCountAt)}
              </span>
            ),
          },
          {
            key: 'accuracy',
            header: 'Accuracy',
            align: 'right',
            cell: (r) => (
              <span className="whitespace-nowrap">
                {r.accuracy == null ? '—' : `${qty(r.accuracy)}%`}
                <span className="block text-[11px] text-text-gray">
                  {r.withinLimit} of {r.counted}
                </span>
              </span>
            ),
          },
          {
            key: 'short',
            header: 'Lost / found',
            align: 'right',
            cell: (r) => (
              <span className="whitespace-nowrap text-sm">
                <span className="text-error">{money(Math.abs(r.short))}</span> /{' '}
                <span className="text-amber-700">{money(r.over)}</span>
              </span>
            ),
          },
          {
            key: 'net',
            header: 'Net',
            align: 'right',
            mobile: 'badge',
            cell: (r) => (
              <span
                className={`font-semibold whitespace-nowrap ${tone(r.net)}`}
              >
                {r.net < 0 ? '−' : r.net > 0 ? '+' : ''}
                {money(Math.abs(r.net))}
              </span>
            ),
          },
        ]}
      />
    </Card>
  );
