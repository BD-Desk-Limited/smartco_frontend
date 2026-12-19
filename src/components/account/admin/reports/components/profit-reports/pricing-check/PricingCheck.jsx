'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaPlus, FaTimes } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import {
  fetchPricingCheckService,
  savePricingTargetsService,
} from '@/services/reportServices';
import { formatCount, formatMoney } from '../../../reportFormat';

/*
  Profit Reports > "Pricing check" (Premium: 'profit_insights'): the products whose price no longer
  makes the margin you want (a target for each category, or one for all), the shelf price that
  would, and what the change is worth a month at today's sales (controllers/pricingCheckController.js).
  Targets can be tried here, and saved by admins with Reports access.
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap';
const UP = '#16A34A';
const DOWN = '#DC2626';
const pct = (v) =>
  v === null || v === undefined
    ? '-'
    : `${Number(v).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
const input =
  'h-9 rounded-md border border-gray-border px-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-green';

// the form's targets from the report's
const draftOf = (targets) => ({
  margin: String(targets.margin),
  rounding: String(targets.rounding),
  categories: targets.categories.map((c) => ({
    category: c.category,
    margin: String(c.margin),
  })),
});
const targetsFromDraft = (draft) => ({
  margin: Number(draft.margin),
  rounding: Number(draft.rounding),
  categories: draft.categories
    .filter((c) => c.category && c.margin !== '')
    .map((c) => ({ category: c.category, margin: Number(c.margin) })),
});

const Kpi = ({ label, value, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const PricingCheck = ({ filters, onLoaded }) => {
  const { branchIds } = filters;
  const [tried, setTried] = useState(null); // targets being tried (null: the saved ones)
  const requestKey = JSON.stringify({ branchIds, targets: tried });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [draft, setDraft] = useState(null);
  const [onlyBelow, setOnlyBelow] = useState(true);
  const [saving, setSaving] = useState({
    busy: false,
    error: null,
    done: false,
  });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchPricingCheckService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) {
        setData(response.data);
        setDraft((d) => d || draftOf(response.data.targets));
      }
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const money = useCallback(
    (value, opts) => formatMoney(value, data?.currency, opts),
    [data?.currency]
  );
  const rows = useMemo(
    () => (data?.rows || []).filter((r) => !onlyBelow || r.below),
    [data, onlyBelow]
  );
  const categoryName = useMemo(
    () => new Map((data?.categories || []).map((c) => [c._id, c.name])),
    [data]
  );

  // insight and export for the page
  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    const top = data.rows.filter((r) => r.below)[0];
    let insight = `${formatCount(t.below)} of ${formatCount(t.checked)} product prices are below their target margin (${pct(data.targets.margin)} unless set for the category).`;
    if (t.below) {
      insight += ` Repriced as suggested, they would add about ${money(t.worth)} a month at today's sales.`;
    }
    if (top) {
      insight += ` Biggest: ${top.name} at ${pct(top.margin)}; ${money(top.shelf)} → ${money(top.suggested)}.`;
    }
    if (t.noCost) {
      insight += ` ${formatCount(t.noCost)} have a material with no cost yet.`;
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Pricing check',
        fileName: 'pricing-check',
        metadata: {
          Report: 'Pricing check',
          Branches: branchIds.length
            ? data.filters.branches
                .filter((b) => branchIds.includes(b._id))
                .map((b) => b.name)
            : ['All branches'],
          Target: `${pct(data.targets.margin)}${data.targets.categories.length ? ', some categories their own' : ''}`,
          Cost: "each product's recipe as listed (no extras), at the latest batch costs",
          Prices: data.includesTax
            ? 'shelf prices include tax; margins are on the price before tax'
            : 'prices are before tax',
          'A month':
            'units sold in the last 28 days x 30/28, at the same sales (customers may buy less at a higher price)',
          Generated: new Date().toLocaleString(),
        },
        data: rows.map((r) => ({
          Product: r.name,
          Category: r.category?.name || '',
          'Price band': r.band,
          Branches: r.branches.map((b) => b.name).join(', '),
          'Shelf price': r.shelf,
          'Price before tax': r.net,
          'Cost a unit': r.unitCost ?? '',
          'Margin (%)': r.margin ?? '',
          'Target (%)': r.target,
          'Suggested shelf price': r.suggested ?? '',
          'Rise (%)': r.rise ?? '',
          'Units a month': r.units,
          'Worth a month': r.worth ?? 0,
        })),
      },
    });
  }, [data, rows, money, branchIds, onLoaded]);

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
  if (!data || !draft) return <Spinner />;

  const t = data.totals;
  const draftTargets = targetsFromDraft(draft);
  const marginOk = draftTargets.margin > 0 && draftTargets.margin < 95;
  const categoriesOk = draftTargets.categories.every(
    (c) => c.margin > 0 && c.margin < 95
  );
  const usedCategories = new Set(draft.categories.map((c) => c.category));
  const freeCategories = data.categories.filter(
    (c) => !usedCategories.has(c._id)
  );
  const setCategory = (i, patch) =>
    setDraft((d) => ({
      ...d,
      categories: d.categories.map((c, j) =>
        j === i ? { ...c, ...patch } : c
      ),
    }));

  const save = async () => {
    setSaving({ busy: true, error: null, done: false });
    const response = await savePricingTargetsService(draftTargets);
    if (response.error) {
      setSaving({ busy: false, error: response.error, done: false });
      return;
    }
    setSaving({ busy: false, error: null, done: true });
    setTried(null);
    setAttempt((n) => n + 1);
  };

  return (
    <div
      className={`flex flex-col gap-4 bg-white pt-3 pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {error && <ErrorInterface error={error} />}

      {/* the targets */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs text-text-gray">
            Target margin
            <span className="flex items-center gap-1">
              <input
                type="number"
                min="1"
                max="94"
                step="1"
                value={draft.margin}
                onChange={(e) => setDraft({ ...draft, margin: e.target.value })}
                className={`${input} w-20`}
              />
              <span className="text-sm text-text-black">%</span>
            </span>
          </label>
          <label className="flex flex-col gap-1 text-xs text-text-gray">
            Round suggested prices up to
            <select
              value={draft.rounding}
              onChange={(e) => setDraft({ ...draft, rounding: e.target.value })}
              className={`${input} w-36`}
            >
              {data.roundings.map((r) => (
                <option key={r} value={r}>
                  {r === 0 ? "Don't round" : `the next ${money(r)}`}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={!marginOk || !categoriesOk}
            onClick={() => setTried(draftTargets)}
            className="h-9 px-4 rounded-md bg-brand-blue text-white text-sm disabled:opacity-50"
          >
            Check
          </button>
          {data.canSave && (
            <button
              type="button"
              disabled={!marginOk || !categoriesOk || saving.busy}
              onClick={save}
              className="h-9 px-4 rounded-md border border-brand-green text-brand-green text-sm disabled:opacity-50"
            >
              {saving.busy ? 'Saving…' : 'Save as the targets'}
            </button>
          )}
          {saving.done && (
            <span className="text-xs text-text-gray">Saved.</span>
          )}
        </div>
        {saving.error && <ErrorInterface error={saving.error} />}

        <div className="flex flex-col gap-2">
          <span className="text-xs text-text-gray">
            Categories with their own target (drinks often run a lower margin
            than food, for example)
          </span>
          {draft.categories.map((c, i) => (
            <div
              key={c.category || `new${i}`}
              className="flex flex-wrap items-center gap-2"
            >
              <select
                value={c.category}
                onChange={(e) => setCategory(i, { category: e.target.value })}
                className={`${input} w-48`}
              >
                <option value="">Choose a category</option>
                {c.category && (
                  <option value={c.category}>
                    {categoryName.get(c.category) || 'Deleted category'}
                  </option>
                )}
                {freeCategories.map((x) => (
                  <option key={x._id} value={x._id}>
                    {x.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                max="94"
                value={c.margin}
                onChange={(e) => setCategory(i, { margin: e.target.value })}
                className={`${input} w-20`}
                aria-label="Target margin for this category"
              />
              <span className="text-sm">%</span>
              <button
                type="button"
                aria-label="Remove"
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    categories: d.categories.filter((_, j) => j !== i),
                  }))
                }
                className="text-text-gray hover:text-red-600 p-1"
              >
                <FaTimes />
              </button>
            </div>
          ))}
          {freeCategories.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setDraft((d) => ({
                  ...d,
                  categories: [
                    ...d.categories,
                    { category: '', margin: d.margin },
                  ],
                }))
              }
              className="self-start flex items-center gap-1 text-sm text-brand-blue hover:underline"
            >
              <FaPlus className="text-xs" /> A category&apos;s own target
            </button>
          )}
        </div>
        {tried && (
          <p className="text-xs text-text-gray">
            Showing the targets you are trying.{' '}
            {data.canSave
              ? 'Save them so everyone sees them.'
              : 'Only an admin can save them.'}
          </p>
        )}
      </section>

      <p className="mx-3 sm:mx-5 rounded-lg border border-gray-border bg-gray-shadow10 px-3 py-2 text-xs text-text-black">
        <span className="font-semibold">How it works:</span> each product&apos;s
        recipe as listed (without extras), at the latest batch costs, against
        its price
        {data.includesTax
          ? ' before tax (your shelf prices include tax; the suggested shelf price adds it back)'
          : ''}
        . &quot;A month&quot; assumes the same sales as the last 28 days; a
        bigger rise may sell less.
      </p>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
        <Kpi
          label="Below target"
          value={`${formatCount(t.below)} of ${formatCount(t.checked)}`}
          note="Product prices (per price band)"
        />
        <Kpi
          label="Worth a month"
          value={
            <span>
              <span style={{ color: UP }} aria-hidden>
                ▲{' '}
              </span>
              {money(t.worth)}
            </span>
          }
          note="If repriced as suggested, at today's sales"
        />
        <Kpi
          label="Target"
          value={pct(data.targets.margin)}
          note={
            data.targets.categories.length
              ? `${formatCount(data.targets.categories.length)} categor${data.targets.categories.length === 1 ? 'y has' : 'ies have'} their own`
              : 'For every product'
          }
        />
        <Kpi
          label="Not checked"
          value={formatCount(t.noCost)}
          note={`A material has no cost yet${t.noPrice ? ` · ${formatCount(t.noPrice)} without a price` : ''}`}
        />
      </section>

      <div className="flex flex-wrap gap-1 px-3 sm:px-5">
        {[
          { key: true, label: `Below target (${formatCount(t.below)})` },
          { key: false, label: 'All products' },
        ].map((o) => (
          <button
            key={String(o.key)}
            type="button"
            aria-pressed={onlyBelow === o.key}
            onClick={() => setOnlyBelow(o.key)}
            className={`px-3 py-1.5 rounded-md text-sm ${onlyBelow === o.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
          >
            {o.label}
          </button>
        ))}
      </div>

      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-shadow10 text-left">
            <tr>
              <th className={th}>Product</th>
              <th className={`${th} text-right`}>Shelf price</th>
              <th className={`${th} text-right`}>Cost a unit</th>
              <th className={`${th} text-right`}>Margin</th>
              <th className={`${th} text-right`}>Suggested</th>
              <th className={`${th} text-right`}>Units a month</th>
              <th className={`${th} text-right`}>Worth a month</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-3 py-6 text-center text-text-gray"
                >
                  {onlyBelow
                    ? 'Every priced product makes its target margin.'
                    : 'No priced products at these branches.'}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr
                key={`${r._id}${r.band}${r.branches[0]?._id}`}
                className="border-t border-gray-border"
              >
                <td className="px-3 py-2">
                  <p className="font-medium">{r.name}</p>
                  <p className="text-xs text-text-gray">
                    {[
                      r.category?.name,
                      r.band && `${r.band} price`,
                      r.branches.map((b) => b.name).join(', '),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </td>
                <td className={`${td} text-right`}>
                  {money(r.shelf)}
                  {data.includesTax && (
                    <span className="block text-xs text-text-gray">
                      {money(r.net)} before tax
                    </span>
                  )}
                </td>
                <td className={`${td} text-right`}>
                  {r.noCost ? (
                    <span className="text-text-gray">No cost yet</span>
                  ) : (
                    money(r.unitCost)
                  )}
                </td>
                <td className={`${td} text-right`}>
                  {r.margin === null ? (
                    '-'
                  ) : (
                    <>
                      <span className="font-medium">
                        <span
                          style={{ color: r.below ? DOWN : UP }}
                          aria-hidden
                        >
                          {r.below ? '▼' : '▲'}{' '}
                        </span>
                        {pct(r.margin)}
                      </span>
                      <span className="block text-xs text-text-gray">
                        target {pct(r.target)}
                      </span>
                    </>
                  )}
                </td>
                <td className={`${td} text-right`}>
                  {r.suggested === null || r.suggested === undefined ? (
                    <span className="text-text-gray">-</span>
                  ) : (
                    <>
                      <span className="font-semibold">
                        {money(r.suggested)}
                      </span>
                      <span className="block text-xs text-text-gray">
                        +{pct(r.rise)}
                      </span>
                    </>
                  )}
                </td>
                <td className={`${td} text-right`}>{formatCount(r.units)}</td>
                <td className={`${td} text-right font-medium`}>
                  {r.worth ? money(r.worth) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-3 py-2 text-xs text-text-gray">
          Change prices in Product Management. A big rise can sell less: think
          about raising it in steps, or a cheaper recipe.
        </p>
      </section>
    </div>
  );
};

export default PricingCheck;
