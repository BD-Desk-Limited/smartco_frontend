'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaBlender } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { fetchConversionsReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import ConversionDetail from './ConversionDetail';
import BranchMultiSelect from '../../commons/BranchMultiSelect';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  "Material Conversions" tab: the prepared materials made in the period (branch managers record
  them, Manager > Conversions). Per conversion: what was made, each ingredient's total used (waste
  included) against the recipe, how much was wasted and what that waste cost, the cost of the batch,
  who made it and who approved it. "Good" is used - wasted: compared with the recipe it shows a
  yield difference that was not waste.
  Gives the page its branch list, insight and export through onLoaded.
*/
const STATUSES = [
  { value: '', label: 'All statuses' },
  { value: 'approved', label: 'Approved' },
  { value: 'pending', label: 'Waiting for approval' },
  { value: 'rejected', label: 'Rejected' },
];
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
const qty = (n) => formatCount(n);
const capital = (text = '') => text.charAt(0).toUpperCase() + text.slice(1);
const signed = (n) => `${n > 0 ? '+' : ''}${qty(n)}`;

// detail / openDetail / goBack: the drill-in (InventoryReports): one conversion in full
const MaterialConversions = ({
  filters,
  onLoaded,
  detail = null,
  openDetail,
  goBack,
}) => {
  const { from, to, branchIds } = filters;
  const [materialIds, setMaterialIds] = useState([]);
  const [status, setStatus] = useState('');
  const requestKey = JSON.stringify({
    from,
    to,
    branchIds,
    materialIds,
    status,
  });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    const body = JSON.parse(requestKey);
    fetchConversionsReportService({
      ...body,
      status: body.status || null,
    }).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key, error: response.error || null });
    });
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
    const top = data.byMaterial[0];
    const insight = t.conversions
      ? `${t.conversions} conversion${t.conversions === 1 ? '' : 's'} between ${rangeLabel(from, to)}, using ${money(t.cost)} of ingredients.${
          top
            ? ` Most made: ${capital(top.material.name)} (${qty(top.made)} ${top.material.unit}).`
            : ''
        } ${
          t.wasteCost > 0
            ? `${money(t.wasteCost)} of ingredients was wasted, in ${t.withWaste} of them.`
            : 'No waste was recorded.'
        }`
      : '';
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: rows.length
        ? {
            title: 'Material Conversions',
            fileName: `material-conversions_${from}_${to}`,
            metadata: {
              Report: 'Material Conversions',
              Period: rangeLabel(from, to),
              Used: 'total taken off stock, waste included',
              Good: 'used - wasted; difference: good - recipe',
              'Waste cost': "wasted x what the ingredient's batches cost",
              Generated: new Date().toLocaleString(),
            },
            // one line per ingredient of each conversion
            data: rows.flatMap((r) =>
              r.inputs.map((i) => ({
                When: when(r.createdAt),
                Branch: r.branch.name,
                Made: capital(r.material.name),
                Quantity: r.quantity,
                Unit: r.material.unit,
                Ingredient: capital(i.material.name),
                'Ingredient unit': i.material.unit,
                Recipe: i.recipe,
                'Used (incl. waste)': i.used,
                Wasted: i.wasted,
                Good: i.good,
                'Difference from recipe': i.difference,
                'Waste cost': i.wasteCost,
                'Batch cost': r.cost,
                'Unit cost': r.unitCost,
                Expires: when(r.expiryDate),
                Status: r.status,
                'Made by': r.madeBy,
                'Approved by': r.approvedBy || '',
                'Waste note': r.wasteNote,
                Note: r.note,
              }))
            ),
          }
        : null,
    });
  }, [data, rows, from, to, money, onLoaded]);

  if (detail?.kind === 'conversion') {
    return (
      <ConversionDetail
        id={detail.id}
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
  if (!data) return <Spinner />;

  const t = data.totals;
  const columns = [
    {
      key: 'when',
      header: 'When',
      mobile: 'subtitle',
      cell: (r) => (
        <span className="whitespace-nowrap">{when(r.createdAt)}</span>
      ),
    },
    ...(manyBranches
      ? [{ key: 'branch', header: 'Branch', cell: (r) => r.branch.name }]
      : []),
    {
      key: 'made',
      header: 'Made',
      mobile: 'title',
      cell: (r) => (
        <span className="font-medium">
          {qty(r.quantity)} {r.material.unit}{' '}
          <span className="uppercase">{r.material.name}</span>
        </span>
      ),
    },
    {
      key: 'inputs',
      header: 'Ingredients: used (incl. waste) / recipe',
      mobile: 'wide',
      cell: (r) => (
        <ul className="flex flex-col gap-0.5 text-xs">
          {r.inputs.map((i) => (
            <li key={i.material._id}>
              <span className="font-medium">{i.material.name}</span>{' '}
              {qty(i.used)} / {qty(i.recipe)} {i.material.unit}
              {i.wasted > 0 && (
                <span className="text-error">
                  {' '}
                  · {qty(i.wasted)} wasted ({money(i.wasteCost)})
                </span>
              )}
              {i.difference !== 0 && (
                <span
                  className={
                    i.difference > 0 ? 'text-amber-700' : 'text-blue-700'
                  }
                  title="What went into it (used - wasted) compared with the recipe"
                >
                  {' '}
                  · {signed(i.difference)} vs recipe
                </span>
              )}
            </li>
          ))}
          {r.wasteNote && (
            <li className="italic text-text-gray">Waste: {r.wasteNote}</li>
          )}
        </ul>
      ),
    },
    {
      key: 'cost',
      header: 'Cost',
      align: 'right',
      cell: (r) => (
        <span className="whitespace-nowrap">
          {money(r.cost)}
          <span className="block text-[11px] text-text-gray">
            {money(r.unitCost)} / {r.material.unit || 'unit'}
          </span>
        </span>
      ),
    },
    {
      key: 'expiry',
      header: 'Expires',
      cell: (r) => (
        <span className="whitespace-nowrap">{when(r.expiryDate)}</span>
      ),
    },
    {
      key: 'people',
      header: 'Made / approved by',
      cell: (r) => (
        <span className="text-xs">
          {r.madeBy || '—'}
          <span className="block text-text-gray">
            {r.status === 'approved'
              ? `Approved by ${r.approvedBy || '—'}`
              : r.status === 'rejected'
                ? `Rejected${r.rejectedBy ? ` by ${r.rejectedBy}` : ''}`
                : 'Waiting for approval'}
          </span>
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      <section className="flex flex-wrap justify-center gap-3">
        <KpiCard
          title="Conversions"
          value={qty(t.conversions)}
          subText={rangeLabel(from, to)}
        />
        <KpiCard
          title="Ingredients used"
          value={money(t.cost)}
          subText="what the ingredients cost"
          color="bg-brand-blue"
        />
        <KpiCard
          title="Waste"
          value={money(t.wasteCost)}
          subText={
            t.cost > 0
              ? `${qty((t.wasteCost / t.cost) * 100)}% of ingredients, in ${t.withWaste} conversion${t.withWaste === 1 ? '' : 's'}`
              : 'no ingredients used'
          }
          color={t.wasteCost > 0 ? 'bg-error' : 'bg-brand-green'}
        />
      </section>

      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <h2 className="text-lg font-semibold text-text-black flex items-center gap-2">
            <FaBlender className="text-brand-blue" /> Material Conversions
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <BranchMultiSelect
              branches={data.materials}
              value={materialIds}
              onChange={setMaterialIds}
              allLabel="All prepared materials"
              noun="material"
              plural="materials"
              Icon={FaBlender}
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

        {data.byMaterial.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {data.byMaterial.map((m) => (
              <span
                key={m.material._id}
                className="rounded-lg border border-gray-border px-3 py-1 text-xs"
              >
                <span className="font-semibold uppercase">
                  {m.material.name}
                </span>{' '}
                {qty(m.made)} {m.material.unit} · {m.conversions}×
                {m.wasteCost > 0 && (
                  <span className="text-error">
                    {' '}
                    · {money(m.wasteCost)} waste
                  </span>
                )}
              </span>
            ))}
          </div>
        )}

        {data.truncated && (
          <p className="text-xs text-amber-700">
            Showing the latest 2,000 conversions. Choose a shorter period to see
            them all.
          </p>
        )}

        <div className={loading ? 'opacity-60 pointer-events-none' : ''}>
          <ResponsiveTable
            align="left"
            rows={rows}
            // a conversion opens in full (and can be approved there while it waits)
            onRowClick={(r) =>
              openDetail?.('material-conversions', {
                kind: 'conversion',
                id: r._id,
              })
            }
            maxHeightClass="md:max-h-[60vh]"
            columns={columns}
            emptyMessage="Nothing was made in this period."
          />
        </div>
      </section>
    </div>
  );
};

export default MaterialConversions;
