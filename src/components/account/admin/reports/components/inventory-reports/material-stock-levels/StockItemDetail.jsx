'use client';
import React, { useEffect, useState } from 'react';
import { FaArrowLeft } from 'react-icons/fa';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { fetchStockItemDetailService } from '@/services/reportServices';
import { formatShelfLife } from '@/utilities/shelfLife';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';
import { LevelPill } from './StockLevelsModal';

/*
  Drill-in from Material Stock Levels: one material or product at one branch.
    materials: its figures, use and production per day, its batches (where each came from:
      a purchase / transfer, a conversion (opens it), or a shortfall left by sales), and the
      conversions that made or used it (each opens)
    products: what it is made of, with the stock of each choice and how many it allows (a material
      opens its own page), and units sold per day
  detail: { item: { _id, name }, itemKind: 'material' | 'product', branch: { _id, name } }
*/
const SOURCES = {
  purchase: 'Purchase',
  transfer: 'Transfer from another branch',
  conversion: 'Made (conversion)',
  shortfall: 'Shortfall (sold before stock came in)',
};
const qty = (n) => formatCount(n);
const when = (value, withTime = true) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : '—';
const LinkButton = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="text-left text-brand-blue hover:underline"
  >
    {children}
  </button>
);

// one day of the stock chart, broken down
const MovementTip = ({ active, payload, unit }) => {
  const d = active && payload?.[0]?.payload;
  if (!d) return null;
  const line = (label, value, className = '') =>
    value ? (
      <p className={className}>
        {label}: {qty(value)} {unit}
      </p>
    ) : null;
  return (
    <div className="rounded-md border border-gray-border bg-white px-3 py-2 text-xs shadow-md">
      <p className="font-semibold mb-1">{d.date}</p>
      <p className="text-blue-800 font-semibold">
        Balance: {qty(d.balance)} {unit}
      </p>
      {line('Bought', d.purchased, 'text-green-800')}
      {line('Transferred in', d.transferIn, 'text-green-800')}
      {line('Made', d.made, 'text-green-800')}
      {line('Sold', d.sold, 'text-amber-800')}
      {line('Used in conversions', d.converted, 'text-amber-800')}
      {line('  of which wasted', d.wasted, 'text-error pl-3')}
      {line('Transferred out', d.transferOut, 'text-amber-800')}
      {line('Wasted (expired, spoiled, missing...)', d.disposed, 'text-error')}
      {line('Stock count correction', d.adjusted, 'text-purple-800')}
    </div>
  );
};

const Figure = ({ label, value, sub }) => (
  <div className="rounded-lg border border-gray-border px-3 py-2 min-w-[8rem]">
    <p className="text-[11px] text-text-gray">{label}</p>
    <p className="text-base font-semibold">{value}</p>
    {sub && <p className="text-[11px] text-text-gray">{sub}</p>}
  </div>
);

const StockItemDetail = ({ detail, filters, onBack, openDetail }) => {
  const { from, to } = filters;
  const key = JSON.stringify({
    kind: detail.itemKind,
    item: detail.item._id,
    branch: detail.branch._id,
    from,
    to,
  });
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetchStockItemDetailService(JSON.parse(key)).then((response) => {
      if (live) {
        setResult({
          key: `${key}${attempt}`,
          data: response.data || null,
          error: response.error || null,
        });
      }
    });
    return () => {
      live = false;
    };
  }, [key, attempt]);

  const loading = result.key !== `${key}${attempt}`;
  const data = result.data;
  const money = (v) => formatMoney(v, data?.currency);
  const openStock = (material) =>
    openDetail('material-stock-levels', {
      kind: 'stock',
      itemKind: 'material',
      item: material,
      branch: detail.branch,
    });
  const openConversion = (id) =>
    openDetail('material-conversions', { kind: 'conversion', id });

  const back = (
    <button
      type="button"
      onClick={onBack}
      className="self-start flex items-center gap-2 text-sm text-brand-blue hover:underline"
    >
      <FaArrowLeft /> Back
    </button>
  );

  if (loading && !data) return <Spinner />;
  if (result.error && !loading) {
    return (
      <div className="flex flex-col gap-3 p-2 md:p-4">
        {back}
        <ErrorInterface error={result.error} />
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="self-start text-brand-blue text-sm hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) return null;

  const s = data.summary;
  const unit = data.item.unit;
  const isProduct = data.kind === 'product';

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      {back}
      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-text-gray">
              {isProduct
                ? 'Product'
                : data.type === 'prepared'
                  ? 'Prepared material'
                  : 'Raw material'}{' '}
              · {data.branch.name}
              {data.item.category ? ` · ${data.item.category}` : ''}
            </p>
            <h2 className="text-xl font-semibold uppercase">
              {data.item.name}
            </h2>
            {data.item.barcode && (
              <p className="text-xs text-text-gray font-mono">
                Barcode {data.item.barcode}
              </p>
            )}
          </div>
          {s?.level && <LevelPill level={s.level} />}
        </div>

        <div className="flex flex-wrap gap-2">
          <Figure
            label={isProduct ? 'Can make now' : 'In stock'}
            value={`${qty(s?.stock || 0)} ${unit}`}
          />
          <Figure
            label="Average daily use"
            value={s?.perDay > 0 ? `${qty(s.perDay)} ${unit}` : 'Not used'}
            sub={rangeLabel(from, to)}
          />
          <Figure
            label="Days left"
            value={
              s?.daysLeft === null || s?.daysLeft === undefined
                ? '—'
                : `${qty(s.daysLeft)} days`
            }
          />
          {!isProduct && (
            <>
              <Figure label="Soonest expiry" value={when(s?.nearestExpiry)} />
              <Figure
                label="Last reconciled"
                value={s?.lastReconciledAt ? when(s.lastReconciledAt) : 'Never'}
              />
            </>
          )}
          {data.item.shelfLifeMinutes > 0 && (
            <Figure
              label="Shelf life"
              value={formatShelfLife(data.item.shelfLifeMinutes)}
            />
          )}
        </div>

        {isProduct
          ? data.daily.length > 0 && (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.daily}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} width={40} />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="used"
                      name={`Sold (${unit})`}
                      stroke="#B45309"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )
          : data.movements?.length > 0 && (
              <div className="flex flex-col gap-1">
                <p className="text-xs text-text-gray">
                  Stock over the period: the balance at the end of each day,
                  what came in (bought, transferred in, made), what went out
                  (sold, used in conversions, transferred out, wasted) and
                  stock-count corrections.
                </p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.movements}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} width={44} />
                      <ReferenceLine y={0} stroke="#9CA3AF" />
                      <Tooltip content={<MovementTip unit={unit} />} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="balance"
                        name="Balance"
                        stroke="#1D4ED8"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="in"
                        name="In"
                        stroke="#5B8C00"
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="out"
                        name="Out"
                        stroke="#B45309"
                        dot={false}
                      />
                      <Line
                        type="stepAfter"
                        dataKey="adjusted"
                        name="Reconciliation"
                        stroke="#7C3AED"
                        strokeDasharray="4 3"
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
      </section>

      {isProduct ? (
        <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-2">
          <h3 className="text-sm font-semibold">What it is made of</h3>
          <p className="text-xs text-text-gray">
            How many can be made: every component that is not optional is
            needed; a component with choices counts its best-stocked one.
          </p>
          <ResponsiveTable
            align="left"
            dense
            rows={data.components.flatMap((c) =>
              c.choices.map((ch, i) => ({ c, ch, first: i === 0 }))
            )}
            getRowKey={(r, i) => `${r.c.name}-${r.ch.material._id}-${i}`}
            columns={[
              {
                key: 'component',
                header: 'Component',
                cell: (r) =>
                  r.first ? (
                    <span className="font-medium">
                      {r.c.name}
                      {r.c.optional && (
                        <span className="text-[11px] text-text-gray">
                          {' '}
                          (optional)
                        </span>
                      )}
                    </span>
                  ) : (
                    ''
                  ),
              },
              {
                key: 'material',
                header: 'Material',
                mobile: 'title',
                cell: (r) => (
                  <LinkButton onClick={() => openStock(r.ch.material)}>
                    {r.ch.material.name}
                  </LinkButton>
                ),
              },
              {
                key: 'need',
                header: 'Each needs',
                cell: (r) => `${qty(r.ch.need)} ${r.ch.material.unit}`,
              },
              {
                key: 'stock',
                header: 'In stock',
                cell: (r) => (
                  <span className={r.ch.stock <= 0 ? 'text-error' : ''}>
                    {qty(r.ch.stock)} {r.ch.material.unit}
                  </span>
                ),
              },
              {
                key: 'can',
                header: 'Enough for',
                cell: (r) => qty(r.ch.canMake),
              },
            ]}
          />
        </section>
      ) : (
        <>
          <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-2">
            <h3 className="text-sm font-semibold">Batches</h3>
            <ResponsiveTable
              align="left"
              dense
              rows={data.batches}
              emptyMessage="No batches at this branch."
              columns={[
                {
                  key: 'number',
                  header: 'Batch',
                  mobile: 'title',
                  cell: (b) => <span className="font-mono">{b.number}</span>,
                },
                {
                  key: 'source',
                  header: 'From',
                  cell: (b) =>
                    b.conversion ? (
                      <LinkButton onClick={() => openConversion(b.conversion)}>
                        {SOURCES.conversion}
                      </LinkButton>
                    ) : (
                      SOURCES[b.source]
                    ),
                },
                {
                  key: 'in',
                  header: 'Came in',
                  cell: (b) => (
                    <span>
                      {qty(b.quantity)} {unit}
                      <span className="block text-[11px] text-text-gray">
                        {when(b.createdAt)}
                      </span>
                    </span>
                  ),
                },
                {
                  key: 'left',
                  header: 'Balance',
                  cell: (b) => (
                    <span className={b.balance < 0 ? 'text-error' : ''}>
                      {qty(b.balance)} {unit}
                    </span>
                  ),
                },
                {
                  key: 'cost',
                  header: 'Unit cost',
                  cell: (b) => money(b.unitCost),
                },
                {
                  key: 'expiry',
                  header: 'Expires',
                  cell: (b) => when(b.expiryDate),
                },
                {
                  key: 'rec',
                  header: 'Reconciled',
                  cell: (b) =>
                    b.lastReconciledAt ? when(b.lastReconciledAt) : 'Never',
                },
              ]}
            />
          </section>

          <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-2">
            <h3 className="text-sm font-semibold">
              Conversions ({rangeLabel(from, to)})
            </h3>
            <ResponsiveTable
              align="left"
              dense
              rows={data.conversions}
              onRowClick={(c) => openConversion(c._id)}
              emptyMessage="Not made or used in a conversion in this period."
              columns={[
                {
                  key: 'when',
                  header: 'When',
                  mobile: 'subtitle',
                  cell: (c) => when(c.createdAt),
                },
                {
                  key: 'what',
                  header: 'Conversion',
                  mobile: 'title',
                  cell: (c) =>
                    c.role === 'made' ? (
                      <span>
                        Made {qty(c.quantity)} {c.material.unit}
                      </span>
                    ) : (
                      <span>
                        Used {qty(c.used)} {unit} to make{' '}
                        <span className="uppercase">{c.material.name}</span>
                        {c.wasted > 0 && (
                          <span className="text-error">
                            {' '}
                            ({qty(c.wasted)} wasted)
                          </span>
                        )}
                      </span>
                    ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  mobile: 'badge',
                  cell: (c) => (
                    <span
                      className={
                        c.status === 'approved'
                          ? 'text-green-700'
                          : c.status === 'rejected'
                            ? 'text-error'
                            : 'text-amber-700'
                      }
                    >
                      {c.status === 'pending' ? 'Waiting' : c.status}
                    </span>
                  ),
                },
              ]}
            />
          </section>
        </>
      )}
    </div>
  );
};

export default StockItemDetail;
