'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaFlask, FaTimes, FaUndo } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchMenuEngineeringPlaygroundService } from '@/services/reportServices';
import { formatCount, formatMoney } from '../../../reportFormat';
import { figuresOf, materialCost } from './playgroundMath';
import { CLASS_STYLE, classOf } from './menuClasses';

/*
  Menu Engineering > Playground: try a product's figures at one branch, nothing saved. Pick which
  batch each material is costed at (or its recipe, for a prepared one, or a typed cost), change the
  shelf price and the options, and see the margin, its group and the profit at the period's sales.
    row      the product's row in the report (its period figures and group)
    group    its group's cuts ({ popularityCut, marginCut })
    branches the branches it can be tried at
*/
const sourceKey = (s) =>
  !s || s.source === 'latest'
    ? 'latest'
    : s.source === 'batch'
      ? `batch:${s.batch}`
      : s.source;
const fromKey = (key, prev) =>
  key.startsWith('batch:')
    ? { source: 'batch', batch: key.slice(6) }
    : key === 'custom'
      ? { source: 'custom', custom: prev?.custom ?? '' }
      : { source: key };
const shortDate = (v) =>
  v
    ? new Date(v).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: '2-digit',
      })
    : '';

// one material line, and a prepared one's ingredients under it when costed by recipe
const MaterialRow = ({
  id,
  quantity,
  depth,
  byId,
  settings,
  setSetting,
  money,
}) => {
  const m = byId.get(String(id));
  if (!m) return null;
  const s = settings[m._id];
  const c = materialCost(m._id, byId, settings);
  const byRecipe =
    m.isGroup &&
    m.recipe.length > 0 &&
    (s?.source === 'recipe' ||
      (sourceKey(s) === 'latest' && m.latestCost === null));
  return (
    <>
      <tr className="border-t border-gray-border align-top">
        <td className="px-2 py-1.5" style={{ paddingLeft: 8 + depth * 16 }}>
          <span className="font-medium">{m.name}</span>
          {m.isGroup && (
            <span className="ml-1 text-[11px] text-text-gray">prepared</span>
          )}
          <span className="block text-[11px] text-text-gray">
            {formatCount(quantity)} {m.unit} per unit
          </span>
        </td>
        <td className="px-2 py-1.5">
          <select
            className="w-full max-w-[230px] rounded-md border border-gray-border px-2 py-1 text-xs bg-white"
            value={sourceKey(s)}
            onChange={(e) => setSetting(m._id, fromKey(e.target.value, s))}
            aria-label={`Cost of ${m.name}`}
          >
            <option value="latest">
              {m.latestCost !== null
                ? `Latest · ${money(m.latestCost)}`
                : m.isGroup && m.recipe.length
                  ? 'Latest: none yet (by recipe)'
                  : 'Latest: no cost yet'}
            </option>
            {m.batches.map((b) => (
              <option key={b._id} value={`batch:${b._id}`}>
                {b.number} · {money(b.unitCost)} · {shortDate(b.createdAt)}
              </option>
            ))}
            {m.isGroup && m.recipe.length > 0 && (
              <option value="recipe">By its recipe</option>
            )}
            <option value="custom">Type a cost…</option>
          </select>
          {s?.source === 'custom' && (
            <input
              type="number"
              min="0"
              step="any"
              value={s.custom}
              onChange={(e) =>
                setSetting(m._id, { source: 'custom', custom: e.target.value })
              }
              placeholder="cost per unit"
              className="mt-1 w-full max-w-[230px] rounded-md border border-gray-border px-2 py-1 text-xs"
              aria-label={`Typed cost of ${m.name}`}
            />
          )}
        </td>
        <td className="px-2 py-1.5 text-right whitespace-nowrap">
          {c.missing ? (
            <span className="text-amber-700 text-xs">no cost</span>
          ) : (
            money(c.cost)
          )}
        </td>
        <td className="px-2 py-1.5 text-right whitespace-nowrap font-medium">
          {money(c.cost * quantity)}
        </td>
      </tr>
      {byRecipe &&
        m.recipe.map((r) => (
          <MaterialRow
            key={`${m._id}-${r.material}`}
            id={r.material}
            quantity={r.quantity * quantity}
            depth={depth + 1}
            byId={byId}
            settings={settings}
            setSetting={setSetting}
            money={money}
          />
        ))}
    </>
  );
};

const Figure = ({ label, value, before, strong }) => (
  <div className="flex justify-between gap-3 text-sm">
    <span className="text-text-gray">{label}</span>
    <span className={strong ? 'font-semibold' : ''}>
      {value}
      {before !== undefined && before !== value && (
        <span className="ml-1 text-[11px] text-text-gray line-through">
          {before}
        </span>
      )}
    </span>
  </div>
);

const Playground = ({ row, group, branches, onClose }) => {
  const [branchId, setBranchId] = useState(branches[0]?._id || '');
  const [loaded, setLoaded] = useState({ key: null, data: null, error: null });
  const [shelf, setShelf] = useState(null); // null: today's price
  const [picks, setPicks] = useState({});
  const [settings, setSettings] = useState({});
  const key = `${row._id}|${branchId}`;
  const loading = loaded.key !== key;
  const data = loading ? null : loaded.data;

  useEffect(() => {
    let live = true;
    fetchMenuEngineeringPlaygroundService({
      product: row._id,
      branchId,
    }).then((r) => {
      if (live)
        setLoaded({ key, data: r.data || null, error: r.error || null });
    });
    return () => {
      live = false;
    };
  }, [key, row._id, branchId]);

  const reset = () => {
    setShelf(null);
    setPicks({});
    setSettings({});
  };
  const money = (v) => formatMoney(v, data?.currency);
  const byId = useMemo(
    () => new Map((data?.materials || []).map((m) => [String(m._id), m])),
    [data]
  );
  const price = shelf ?? data?.price?.shelf ?? 0;
  const now = figuresOf({ data, shelf: price, picks, settings });
  const was = figuresOf({
    data,
    shelf: data?.price?.shelf ?? 0,
    picks: {},
    settings: {},
  });
  const tried = now ? classOf(row.popular, now.margin, group.marginCut) : null;
  const atSales = now ? now.margin * row.quantity : 0;

  const setSetting = (id, next) =>
    setSettings((prev) => ({ ...prev, [id]: next }));

  return (
    <div
      className="inset-0 fixed bg-black bg-opacity-60 z-[80] flex justify-center items-start sm:items-center p-2 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Playground: ${row.name}`}
    >
      <div className="bg-white rounded-xl w-full max-w-5xl max-h-[95vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white z-10 flex flex-wrap items-center gap-2 border-b border-gray-border px-4 py-3">
          <FaFlask className="text-brand-blue" />
          <h3 className="font-semibold mr-auto">
            Playground · {row.name}
            <span className="block text-xs font-normal text-text-gray">
              Try other costs and prices. Nothing is saved.
            </span>
          </h3>
          {branches.length > 1 && (
            <select
              value={branchId}
              onChange={(e) => {
                setBranchId(e.target.value);
                reset();
              }}
              className="rounded-md border border-gray-border px-2 py-1 text-sm bg-white"
              aria-label="Branch"
            >
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-1 rounded-md border border-gray-border px-2 py-1 text-sm hover:bg-gray-shadow10"
          >
            <FaUndo className="text-xs" /> Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-md p-2 hover:bg-gray-shadow10"
          >
            <FaTimes />
          </button>
        </div>

        {loading ? (
          <div className="py-16">
            <Spinner />
          </div>
        ) : loaded.error || !data ? (
          <div className="p-6">
            <ErrorInterface error={loaded.error || 'Could not load it.'} />
          </div>
        ) : (
          <div className="grid lg:grid-cols-[1fr_300px] gap-4 p-4">
            <div className="flex flex-col gap-4 min-w-0">
              {/* price and options */}
              <section className="flex flex-col gap-2">
                <label className="text-sm font-medium flex flex-wrap items-center gap-2">
                  Shelf price at {data.branch.name}
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={shelf ?? data.price.shelf ?? ''}
                    onChange={(e) =>
                      setShelf(
                        e.target.value === '' ? 0 : Number(e.target.value)
                      )
                    }
                    className="w-32 rounded-md border border-gray-border px-2 py-1 text-sm"
                  />
                  <span className="text-xs font-normal text-text-gray">
                    {data.price.includesTax
                      ? 'what the customer pays, tax in'
                      : 'before tax'}{' '}
                    · today {money(data.price.shelf)}
                  </span>
                </label>
                {data.product.components.some(
                  (c) =>
                    c.choices.length > 1 ||
                    (c.isOptional &&
                      !c.choices.every(
                        (ch) => byId.get(ch.material)?.packaging
                      ))
                ) && (
                  <div className="flex flex-wrap gap-2">
                    {data.product.components.map((c, i) => {
                      const packagingOnly = c.choices.every(
                        (ch) => byId.get(ch.material)?.packaging
                      );
                      if (
                        packagingOnly ||
                        (!c.isOptional && c.choices.length < 2)
                      )
                        return null;
                      const value =
                        picks[i] === undefined
                          ? c.isOptional
                            ? ''
                            : '0'
                          : picks[i] === null
                            ? ''
                            : String(picks[i]);
                      return (
                        <select
                          key={i}
                          value={value}
                          onChange={(e) =>
                            setPicks((prev) => ({
                              ...prev,
                              [i]:
                                e.target.value === ''
                                  ? null
                                  : Number(e.target.value),
                            }))
                          }
                          className="rounded-md border border-gray-border px-2 py-1 text-xs bg-white"
                          aria-label={
                            c.isOptional ? 'Optional extra' : 'Choice'
                          }
                        >
                          {c.isOptional && <option value="">No extra</option>}
                          {c.choices.map((ch, j) => (
                            <option key={ch.material} value={j}>
                              {byId.get(ch.material)?.name || 'Material'}
                              {ch.extraPrice
                                ? ` (+${money(ch.extraPrice)})`
                                : ''}
                            </option>
                          ))}
                        </select>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* materials */}
              <section className="overflow-x-auto rounded-lg border border-gray-border">
                <table className="w-full text-sm">
                  <thead className="bg-gray-shadow10">
                    <tr className="text-xs text-text-gray uppercase tracking-wide">
                      <th className="px-2 py-2 text-left font-medium">
                        Material
                      </th>
                      <th className="px-2 py-2 text-left font-medium">
                        Costed at
                      </th>
                      <th className="px-2 py-2 text-right font-medium">
                        Unit cost
                      </th>
                      <th className="px-2 py-2 text-right font-medium">
                        In one
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {now.lines.map((l) => (
                      <MaterialRow
                        key={`${l.component}-${l.material}`}
                        id={l.material}
                        quantity={l.quantity}
                        depth={0}
                        byId={byId}
                        settings={settings}
                        setSetting={setSetting}
                        money={money}
                      />
                    ))}
                  </tbody>
                </table>
                {!now.lines.length && (
                  <p className="p-4 text-sm text-text-gray">
                    This product uses no materials.
                  </p>
                )}
              </section>
              <p className="text-xs text-text-gray">
                A batch is one bought, made or transferred in at this branch
                (newest first). &quot;By its recipe&quot; prices a prepared
                material from its ingredients, each at its own setting.
              </p>
            </div>

            {/* the result */}
            <aside className="flex flex-col gap-3 rounded-xl border border-gray-border p-3 h-fit lg:sticky lg:top-20">
              <h4 className="font-semibold">One unit</h4>
              <Figure
                label="Customer pays"
                value={money(now.pays)}
                before={money(was.pays)}
              />
              <Figure label="Tax" value={money(now.tax)} />
              <Figure
                label="Net price"
                value={money(now.net)}
                before={money(was.net)}
              />
              <Figure
                label="Cost"
                value={money(now.cost)}
                before={money(was.cost)}
              />
              <Figure
                label="Margin"
                value={money(now.margin)}
                before={money(was.margin)}
                strong
              />
              <Figure
                label="Margin %"
                value={
                  now.marginPct === null ? '-' : `${now.marginPct.toFixed(1)}%`
                }
              />
              {now.missing && (
                <p className="text-xs text-amber-700">
                  A material has no cost: it counts as 0. Pick a batch or type
                  one.
                </p>
              )}
              <div className="border-t border-gray-border pt-3 flex flex-col gap-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-text-gray">Group</span>
                  <span className="flex items-center gap-1.5">
                    <ClassChip value={row.class} />
                    {tried !== row.class && (
                      <>
                        → <ClassChip value={tried} />
                      </>
                    )}
                  </span>
                </div>
                <p className="text-[11px] text-text-gray">
                  Margin needed for the group&apos;s top half:{' '}
                  {money(group.marginCut)} a unit. How well it sells does not
                  change here.
                </p>
              </div>
              <div className="border-t border-gray-border pt-3 flex flex-col gap-1">
                <Figure
                  label={`At the period's ${formatCount(row.quantity)} sold`}
                  value={money(atSales)}
                  strong
                />
                <Figure label="It made" value={money(row.profit)} />
                <Figure
                  label="Difference"
                  value={`${atSales - row.profit >= 0 ? '+' : ''}${money(atSales - row.profit)}`}
                />
                <p className="text-[11px] text-text-gray mt-1">
                  The period&apos;s figures are what it really sold at, after
                  any discounts ({money(row.unitPrice)} a unit, cost{' '}
                  {money(row.unitCost)}); the playground is at list price.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};

const ClassChip = ({ value }) => {
  const style = CLASS_STYLE[value];
  if (!style) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-gray-border px-2 py-0.5 text-xs">
      <span style={{ color: style.color }} aria-hidden>
        {style.symbol}
      </span>
      {style.label}
    </span>
  );
};

export { ClassChip };
export default Playground;
