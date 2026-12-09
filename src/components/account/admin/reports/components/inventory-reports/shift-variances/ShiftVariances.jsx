'use client';
import React, { useCallback, useEffect, useState } from 'react';
import {
  FaBalanceScale,
  FaChevronDown,
  FaChevronRight,
  FaUserClock,
  FaUsers,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { fetchShiftVariancesReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  "Shift Variances" tab (Pro: shifts; server: shiftVariancesReport): what the closing counts of
  the shifts closed in the period found at the work stations, expected against counted.
    - headline: accuracy (counted lines within the shift's variance limit), lost, found, shifts
      closed without a count
    - by shift: most lost first; open one for its differences
    - by material: every shift count of each material added up (opens its stock drill-in)
    - by staff: a shift's differences count for everyone on it
  Values are at today's cost: shifts post nothing, so their counts carry no cost of their own.
*/
const SHOWN = 10;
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
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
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

const ShiftVariances = ({ filters, onLoaded, openDetail }) => {
  const { from, to, branchIds = [] } = filters;
  const key = JSON.stringify({ from, to, branchIds });
  const [attempt, setAttempt] = useState(0);
  const [report, setReport] = useState({ key: null, data: null, error: null });
  const [expanded, setExpanded] = useState(() => new Set());
  const [allShifts, setAllShifts] = useState(false);
  const [allMaterials, setAllMaterials] = useState(false);

  useEffect(() => {
    let live = true;
    const tried = `${key}${attempt}`;
    fetchShiftVariancesReportService(JSON.parse(key)).then((response) => {
      if (live) {
        setReport((prev) => ({
          key: tried,
          data: response.data || prev.data,
          error: response.error || null,
        }));
      }
    });
    return () => {
      live = false;
    };
  }, [key, attempt]);
  const data = report.data;
  const loading = report.key !== `${key}${attempt}`;
  const money = useCallback(
    (value) => formatMoney(value, data?.currency),
    [data?.currency]
  );

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const worst = data.byMaterial.find((m) => m.value < 0);
    let insight = t.lines
      ? `Between ${rangeLabel(from, to)}, ${t.counted} shift count(s) checked ${t.lines} figure(s): ${t.accuracy}% were within the variance limit. ${money(Math.abs(t.short))} was found short and ${money(t.over)} extra (at today's cost).`
      : `No shift closed with a count between ${rangeLabel(from, to)}.`;
    if (worst) {
      insight += ` Most lost: ${worst.material.name.toUpperCase()} (${money(Math.abs(worst.value))}).`;
    }
    if (t.uncounted) {
      insight += ` ${t.uncounted} shift(s) closed without a count.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: data.shifts.some((s) => s.items.length)
        ? {
            title: 'Shift Variances',
            fileName: `shift-variances_${from}_${to}`,
            metadata: {
              Report: 'Shift Variances',
              Period: `${rangeLabel(from, to)} (shifts closed in it)`,
              Accuracy: `${t.accuracy}% of ${t.lines} counted figures within the variance limit`,
              Value: "the difference at today's cost",
              Generated: new Date().toLocaleString(),
            },
            data: data.shifts.flatMap((s) =>
              s.items.map((i) => ({
                Shift: `${s.name} ${s.number}`,
                Branch: s.branch.name,
                Closed: when(s.closedAt),
                Staff: s.staff.map((p) => p.name).join(', '),
                Material: i.name.toUpperCase(),
                Unit: i.unit,
                Expected: i.expected,
                Counted: i.counted,
                Variance: i.variance,
                '%': i.percent,
                Value: i.value,
                'Over the limit': i.overLimit ? 'yes' : '',
                Reason: i.reason,
              }))
            ),
            totals: {
              Shift: 'Total',
              Branch: '',
              Closed: '',
              Staff: '',
              Material: '',
              Unit: '',
              Expected: '',
              Counted: '',
              Variance: '',
              '%': '',
              Value: t.net,
              'Over the limit': '',
              Reason: '',
            },
          }
        : null,
    });
  }, [data, from, to, money, onLoaded]);

  if (report.error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <ErrorInterface error={report.error} />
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
  const manyBranches = data.filters.branches.length > 1;
  const toggle = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const openStock = (r) =>
    openDetail?.('material-stock-levels', {
      kind: 'stock',
      itemKind: 'material',
      item: { _id: r.material._id, name: r.material.name },
      branch: r.branch,
    });
  const shifts = allShifts ? data.shifts : data.shifts.slice(0, SHOWN);
  const materials = allMaterials
    ? data.byMaterial
    : data.byMaterial.slice(0, SHOWN);

  return (
    <div
      className={`flex flex-col gap-3 p-2 md:p-4 ${loading ? 'opacity-60' : ''}`}
    >
      {report.error && <ErrorInterface error={report.error} />}
      <section className="flex flex-wrap justify-center gap-3">
        <KpiCard
          title="Accuracy"
          value={t.accuracy == null ? '—' : `${formatCount(t.accuracy)}%`}
          subText={
            t.lines
              ? `${t.withinLimit} of ${t.lines} counted within the limit · ${t.matched} exact`
              : 'no shift counts in this period'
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
          title="Shifts closed"
          value={formatCount(t.shifts)}
          subText={`${t.counted} with a count`}
          color="bg-brand-blue"
        />
        <KpiCard
          title="Closed without a count"
          value={formatCount(t.uncounted)}
          subText="nothing to check them against"
          color={t.uncounted ? 'bg-amber-600' : 'bg-brand-green'}
        />
      </section>
      {data.truncated && (
        <p className="text-xs text-amber-700 text-center">
          Only the latest {data.shifts.length} shifts are included. Choose a
          shorter period to see them all.
        </p>
      )}

      <Card
        icon={FaUserClock}
        title="By shift"
        note="Each shift closed in the period, most lost first. Open one to see what differed. Values are at today's cost."
      >
        {data.shifts.length ? (
          <ul className="flex flex-col divide-y divide-gray-border rounded-md border border-gray-border">
            {shifts.map((s) => {
              const isOpen = expanded.has(s._id);
              return (
                <li key={s._id} className="text-sm">
                  <button
                    type="button"
                    onClick={() => toggle(s._id)}
                    aria-expanded={isOpen}
                    disabled={!s.counted}
                    className="w-full flex flex-wrap items-center gap-x-3 gap-y-1 p-2 text-left hover:bg-gray-shadow10 disabled:hover:bg-transparent disabled:cursor-default"
                  >
                    <span className="text-text-gray w-4">
                      {s.counted ? (
                        isOpen ? (
                          <FaChevronDown />
                        ) : (
                          <FaChevronRight />
                        )
                      ) : null}
                    </span>
                    <span className="flex-1 min-w-[12rem]">
                      <span className="font-medium">
                        {s.name} {s.number}
                      </span>
                      <span className="block text-xs text-text-gray">
                        {manyBranches ? `${s.branch.name} · ` : ''}closed{' '}
                        {when(s.closedAt)}
                        {s.closedBy ? ` by ${s.closedBy}` : ''}
                        {s.staff.length
                          ? ` · ${s.staff.map((p) => p.name).join(', ')}`
                          : ''}
                      </span>
                    </span>
                    {s.counted ? (
                      <>
                        <span className="text-xs text-text-gray whitespace-nowrap">
                          {s.withinLimit}/{s.lines} within limit
                        </span>
                        <span
                          className={`font-semibold whitespace-nowrap ${tone(s.net)}`}
                        >
                          {s.net < 0 ? '−' : ''}
                          {money(Math.abs(s.net))}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5">
                        closed without a count
                      </span>
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-2 pb-3 pl-9">
                      {s.items.length ? (
                        <ResponsiveTable
                          align="left"
                          dense
                          rows={s.items}
                          getRowKey={(i) => i.material}
                          columns={[
                            {
                              key: 'name',
                              header: 'Material',
                              mobile: 'title',
                              cell: (i) => (
                                <span className="font-medium uppercase">
                                  {i.name}
                                  {i.reason && (
                                    <span className="block text-[11px] font-normal normal-case text-text-gray">
                                      Reason: {i.reason}
                                    </span>
                                  )}
                                </span>
                              ),
                            },
                            {
                              key: 'expected',
                              header: 'Expected',
                              align: 'right',
                              cell: (i) =>
                                `${formatCount(i.expected)} ${i.unit}`,
                            },
                            {
                              key: 'counted',
                              header: 'Counted',
                              align: 'right',
                              cell: (i) =>
                                `${formatCount(i.counted)} ${i.unit}`,
                            },
                            {
                              key: 'variance',
                              header: 'Difference',
                              align: 'right',
                              mobile: 'subtitle',
                              cell: (i) => (
                                <span className={tone(i.variance)}>
                                  {signed(i.variance)} ({pct(i.percent)})
                                  {i.overLimit && (
                                    <span className="ml-1 text-[10px] rounded-full bg-red-50 text-error px-1.5">
                                      over limit
                                    </span>
                                  )}
                                </span>
                              ),
                            },
                            {
                              key: 'value',
                              header: 'Value',
                              align: 'right',
                              mobile: 'badge',
                              cell: (i) => (
                                <span className={tone(i.value)}>
                                  {i.value < 0 ? '−' : ''}
                                  {money(Math.abs(i.value))}
                                </span>
                              ),
                            },
                          ]}
                        />
                      ) : (
                        <p className="text-xs text-green-700">
                          Everything counted matched what was expected.
                        </p>
                      )}
                      {s.note && (
                        <p className="text-xs text-text-gray mt-1">
                          Note: {s.note}
                        </p>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-text-gray">
            No shift closed in this period at these branches.
          </p>
        )}
        <More
          total={data.shifts.length}
          open={allShifts}
          onToggle={() => setAllShifts((v) => !v)}
        />
      </Card>

      {data.byMaterial.length > 0 && (
        <Card
          icon={FaBalanceScale}
          title="By material"
          note="Every shift count of each material in the period added up, most lost first. Open one to see its stock and movements."
        >
          <ResponsiveTable
            align="left"
            rows={materials}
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
                ? [
                    {
                      key: 'branch',
                      header: 'Branch',
                      cell: (r) => r.branch.name,
                    },
                  ]
                : []),
              {
                key: 'counts',
                header: 'Counted',
                align: 'right',
                mobile: 'subtitle',
                cell: (r) => `${r.counts}×`,
              },
              {
                key: 'short',
                header: 'Short',
                align: 'right',
                cell: (r) => (
                  <span className={r.short ? 'text-error' : ''}>
                    {signed(r.short)} {r.material.unit}
                  </span>
                ),
              },
              {
                key: 'over',
                header: 'Over',
                align: 'right',
                cell: (r) => (
                  <span className={r.over ? 'text-amber-700' : ''}>
                    {signed(r.over)} {r.material.unit}
                  </span>
                ),
              },
              {
                key: 'worst',
                header: 'Worst %',
                align: 'right',
                cell: (r) => pct(r.worstPercent),
              },
              {
                key: 'value',
                header: 'Value',
                align: 'right',
                mobile: 'badge',
                cell: (r) => (
                  <span className={`font-semibold ${tone(r.value)}`}>
                    {r.value < 0 ? '−' : ''}
                    {money(Math.abs(r.value))}
                  </span>
                ),
              },
            ]}
          />
          <More
            total={data.byMaterial.length}
            open={allMaterials}
            onToggle={() => setAllMaterials((v) => !v)}
          />
        </Card>
      )}

      {data.byStaff.length > 0 && (
        <Card
          icon={FaUsers}
          title="By staff"
          note="The counted shifts each person was on. A shift's differences count for everyone on it, so read this as a pattern, not blame."
        >
          <ResponsiveTable
            align="left"
            rows={data.byStaff}
            getRowKey={(r) => r._id}
            columns={[
              {
                key: 'name',
                header: 'Staff',
                mobile: 'title',
                cell: (r) => <span className="font-medium">{r.name}</span>,
              },
              {
                key: 'shifts',
                header: 'Counted shifts',
                align: 'right',
                mobile: 'subtitle',
                cell: (r) => formatCount(r.shifts),
              },
              {
                key: 'short',
                header: 'Short',
                align: 'right',
                cell: (r) => (
                  <span className={r.short ? 'text-error' : ''}>
                    {money(Math.abs(r.short))}
                  </span>
                ),
              },
              {
                key: 'over',
                header: 'Over',
                align: 'right',
                cell: (r) => money(r.over),
              },
              {
                key: 'net',
                header: 'Net',
                align: 'right',
                mobile: 'badge',
                cell: (r) => (
                  <span className={`font-semibold ${tone(r.net)}`}>
                    {r.net < 0 ? '−' : ''}
                    {money(Math.abs(r.net))}
                  </span>
                ),
              },
            ]}
          />
        </Card>
      )}
    </div>
  );
};

export default ShiftVariances;
