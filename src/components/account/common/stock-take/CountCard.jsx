'use client';
import React from 'react';
import { FaCheckCircle, FaMinus, FaPlus, FaUndo } from 'react-icons/fa';

/*
  One material on the count sheet: a row per batch (those with stock, then the one used up most
  recently; more on request; "batch not listed" when the label is gone). Each row takes packs and
  loose units, e.g. 2 x Box of 120 + 15 pcs = 255 pcs. The batch ticked is where scans go.
  A box left empty is "not counted"; 0 means counted, none there.
  wip: a work station, where what is in use is counted per material (one figure, no batches).
  onClear: clear every figure on the card (back to not counted here).
*/
export const NONE = 'none'; // the "batch not listed" row
export const figureKey = (area, material, batch) =>
  `${area || ''}|${material}|${batch || NONE}`;
export const inputId = (material, batch, part) =>
  `count-${material}-${batch || NONE}-${part}`;
const num = (v) =>
  v === '' || v === undefined || v === null ? null : Number(v);
export const figureTotal = (figure, packs) => {
  if (!figure) return null;
  const entered = [
    num(figure.loose),
    ...Object.values(figure.packs || {}).map(num),
  ].filter((v) => v !== null && !Number.isNaN(v));
  if (!entered.length) return null;
  return (
    (num(figure.loose) || 0) +
    packs.reduce(
      (s, p) => s + (num(figure.packs?.[p._id]) || 0) * p.quantity,
      0
    ) +
    // a pack no longer offered but still on the figure
    Object.entries(figure.packs || {})
      .filter(([id]) => !packs.some((p) => p._id === id))
      .reduce(
        (s, [id, c]) => s + (num(c) || 0) * (figure.packQuantity?.[id] || 0),
        0
      )
  );
};
export const fmt = (n) =>
  Number(n || 0).toLocaleString('en', { maximumFractionDigits: 3 });
const day = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: '2-digit',
      })
    : null;

const Stepper = ({ id, value, onChange, label, big, onEnter }) => (
  <span className="flex items-center gap-1">
    <button
      type="button"
      tabIndex={-1}
      onClick={() => onChange(Math.max(0, (num(value) || 0) - 1))}
      aria-label={`One less ${label}`}
      className={`${big ? 'h-11 w-11' : 'h-9 w-9'} rounded-md border border-gray-border flex items-center justify-center text-text-gray`}
    >
      <FaMinus className="text-xs" />
    </button>
    <input
      id={id}
      type="number"
      inputMode="decimal"
      min={0}
      step="any"
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onEnter?.();
        }
      }}
      onFocus={(e) => e.target.select()}
      placeholder="–"
      aria-label={label}
      className={`${big ? 'h-11 w-20 text-lg' : 'h-9 w-16 text-sm'} rounded-md border border-gray-border px-2 text-center text-text-black`}
    />
    <button
      type="button"
      tabIndex={-1}
      onClick={() => onChange((num(value) || 0) + 1)}
      aria-label={`One more ${label}`}
      className={`${big ? 'h-11 w-11' : 'h-9 w-9'} rounded-md border border-gray-border flex items-center justify-center text-text-gray`}
    >
      <FaPlus className="text-xs" />
    </button>
  </span>
);

const CountCard = ({
  material,
  area,
  figures,
  target,
  onTarget,
  onChange,
  showUnlisted,
  onShowUnlisted,
  extraBatches,
  onMoreBatches,
  loadingMore,
  elsewhere,
  readOnly,
  big = false,
  onEnter,
  wip = false,
  onClear,
}) => {
  const listed = [...material.batches, ...(extraBatches || [])].filter(
    (b, i, all) => all.findIndex((x) => x._id === b._id) === i
  );
  const unlistedKey = figureKey(area, material._id, null);
  const rows = wip
    ? [{ batch: null, key: unlistedKey }]
    : [
        ...listed.map((b) => ({
          batch: b,
          key: figureKey(area, material._id, b._id),
        })),
        ...(showUnlisted || figures[unlistedKey]
          ? [{ batch: null, key: unlistedKey }]
          : []),
      ];
  const totals = rows.map((r) => figureTotal(figures[r.key], material.packs));
  const counted = totals.some((t) => t !== null);
  const sum = totals.reduce((s, t) => s + (t || 0), 0);

  return (
    <article className="bg-white rounded-xl border border-gray-border p-3 flex flex-col gap-2 text-text-black">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold uppercase flex items-center gap-2">
            {counted && (
              <FaCheckCircle className="text-green-600" aria-label="Counted" />
            )}
            {material.name}
          </h3>
          <p className="text-[11px] text-text-gray">
            {material.category}
            {material.category ? ' · ' : ''}
            in {material.unit || 'units'}
            {material.prepared ? ' · prepared' : ''}
            {elsewhere ? ` · also counted ${elsewhere}` : ''}
          </p>
        </div>
        {counted && (
          <span className="flex items-center gap-2">
            <span className="text-sm font-semibold whitespace-nowrap">
              {fmt(sum)} {material.unit}
            </span>
            {!readOnly && onClear && (
              <button
                type="button"
                onClick={onClear}
                aria-label={`Clear the count of ${material.name} here`}
                title="Clear: back to not counted"
                className="h-8 px-2 rounded-md border border-red-300 text-red-700 text-xs flex items-center gap-1"
              >
                <FaUndo /> Clear
              </button>
            )}
          </span>
        )}
      </header>

      {rows.length === 0 && (
        <p className="text-sm text-text-gray">
          No batches of this here. If you find some, count them as a batch not
          listed.
        </p>
      )}
      <ul className="flex flex-col divide-y divide-gray-border">
        {rows.map(({ batch, key }, i) => {
          const figure = figures[key] || {};
          const total = totals[i];
          const batchId = batch?._id || null;
          return (
            <li key={key} className="py-2 flex flex-col gap-2">
              <label className="flex items-start gap-2 text-sm">
                {!readOnly && !wip && (
                  <input
                    type="radio"
                    name={`target-${material._id}`}
                    checked={target === (batchId || NONE)}
                    onChange={() => onTarget(batchId || NONE)}
                    className="mt-1"
                    aria-label="Scans go to this batch"
                  />
                )}
                <span className="flex-1">
                  {batch ? (
                    <>
                      <span className="font-mono">{batch.number}</span>
                      {batch.brand && <span> · {batch.brand}</span>}
                      {batch.expiryDate && (
                        <span> · exp {day(batch.expiryDate)}</span>
                      )}
                      {batch.pack && (
                        <span>
                          {' '}
                          · came in {batch.pack.name} (pack of{' '}
                          {fmt(batch.pack.quantity)})
                        </span>
                      )}
                      {batch.emptied && (
                        <span className="ml-1 rounded bg-gray-100 px-1 text-[11px] text-text-gray">
                          used up
                        </span>
                      )}
                      {batch.balance !== undefined && (
                        <span className="block text-[11px] text-text-gray">
                          System: {fmt(batch.balance)} {material.unit}
                        </span>
                      )}
                    </>
                  ) : wip ? (
                    <span className="italic">In use here</span>
                  ) : (
                    <span className="italic">Batch not listed / no label</span>
                  )}
                  {figure.countedBy && (
                    <span className="block text-[11px] text-text-gray">
                      counted by {figure.countedBy}
                      {figure.fromShift
                        ? ` · from shift ${figure.fromShift} closing`
                        : ''}
                      {figure.pending ? ' · saving…' : ''}
                    </span>
                  )}
                </span>
                {total !== null && (
                  <span className="font-semibold whitespace-nowrap">
                    {fmt(total)} {material.unit}
                  </span>
                )}
              </label>
              {!readOnly && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-6">
                  {material.packs.map((p) => (
                    <span
                      key={p._id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <Stepper
                        id={inputId(material._id, batchId, p._id)}
                        value={figure.packs?.[p._id]}
                        label={p.name}
                        big={big}
                        onEnter={onEnter}
                        onChange={(v) =>
                          onChange(key, {
                            ...figure,
                            packs: { ...(figure.packs || {}), [p._id]: v },
                          })
                        }
                      />
                      <span className="text-xs text-text-gray leading-tight">
                        × {p.name}
                        <span className="block text-[11px]">
                          pack of {fmt(p.quantity)} {material.unit}
                        </span>
                      </span>
                    </span>
                  ))}
                  <span className="flex items-center gap-2 text-sm">
                    {material.packs.length > 0 && (
                      <span className="text-text-gray">+</span>
                    )}
                    <Stepper
                      id={inputId(material._id, batchId, 'loose')}
                      value={figure.loose}
                      label={
                        material.packs.length
                          ? `loose ${material.unit}`
                          : material.unit || 'quantity'
                      }
                      big={big}
                      onEnter={onEnter}
                      onChange={(v) => onChange(key, { ...figure, loose: v })}
                    />
                    <span className="text-xs text-text-gray">
                      {material.packs.length ? 'loose ' : ''}
                      {material.unit}
                    </span>
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {!readOnly && !wip && (
        <div className="flex flex-wrap gap-3 text-xs">
          {material.moreBatches > 0 && !extraBatches && (
            <button
              type="button"
              onClick={onMoreBatches}
              disabled={loadingMore}
              className="text-brand-blue hover:underline"
            >
              {loadingMore
                ? 'Loading…'
                : `Show ${material.moreBatches} older batch${material.moreBatches === 1 ? '' : 'es'}`}
            </button>
          )}
          {!showUnlisted && !figures[unlistedKey] && (
            <button
              type="button"
              onClick={onShowUnlisted}
              className="text-brand-blue hover:underline"
            >
              Batch not listed?
            </button>
          )}
        </div>
      )}
    </article>
  );
};

export default CountCard;
