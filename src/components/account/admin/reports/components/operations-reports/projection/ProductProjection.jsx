'use client';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FaBullhorn,
  FaCheckCircle,
  FaExclamationTriangle,
  FaUndo,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  fetchProjectionService,
  publishProjectionService,
  saveProjectionService,
} from '@/services/reportServices';
import { bucketLabel, formatCount, formatMoney } from '../../../reportFormat';
import { hourTick } from '../../sales-reports/sales-by-hour/hourFormat';

/*
  Operations Reports > "Product projection" (Pro: 'production_planning'): what a branch is likely to
  sell on its coming days (the same weekday of the last 8 weeks, recent weeks counting more, plus
  the orders already booked for the day), what to make for it and by when, and the stock it is
  short of. The manager can:
    - scale the whole plan at once: a sales target (e.g. 1,000,000 -> 750,000) or a percentage;
      booked orders always stay as booked, the rest grows or shrinks;
    - put in their own expected sales for a product on a day (a one-off or special day), with a note;
    - publish the days for production staff (Production station > Plan). A change after publishing
      shows as "changed since publishing" until it is published again.
  One branch at a time (the first chosen in Branches, else the viewer's first branch).
  (controllers/productionPlanController.js, utilities/productionProjection.js)
*/
const th =
  'px-3 py-2 font-medium text-xs text-text-gray uppercase tracking-wide whitespace-nowrap';
const td = 'px-3 py-2 whitespace-nowrap text-right';
const BAD = '#DC2626';
const SPANS = [
  { days: 1, label: '1 day' },
  { days: 3, label: '3 days' },
  { days: 7, label: '7 days' },
];
const one = (v) =>
  v === null || v === undefined
    ? '-'
    : Number(v).toLocaleString('en', { maximumFractionDigits: 1 });
const qty = (v, unit) =>
  `${Number(v || 0).toLocaleString('en', { maximumFractionDigits: 2 })}${unit ? ` ${unit}` : ''}`;
const pctText = (scale) =>
  `${Number(scale * 100).toLocaleString('en', { maximumFractionDigits: 1 })}%`;
// 'YYYY-MM-DD' + n days
const addDays = (date, n) => {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
};
const dayName = (day) => `${day.label.slice(0, 3)} ${bucketLabel(day.date)}`;
const readyText = (h) =>
  h === null || h === undefined ? 'before opening' : `by ${hourTick(h)}`;
const stamp = (at) =>
  at
    ? new Date(at).toLocaleString('en', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : '';

const Kpi = ({ label, value, note }) => (
  <div className="rounded-xl border border-gray-border p-3 flex flex-col gap-1 shadow-sm">
    <span className="text-xs text-text-gray uppercase tracking-wide">
      {label}
    </span>
    <span className="text-xl font-bold">{value}</span>
    <span className="text-xs text-text-gray">{note}</span>
  </div>
);

const Pill = ({ tone, children }) => {
  const tones = {
    good: 'bg-green-shadow7 text-brand-green',
    warn: 'bg-amber-50 text-amber-700',
    none: 'bg-gray-shadow10 text-text-gray',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${tones[tone]}`}
    >
      {children}
    </span>
  );
};

const PublishState = ({ plan }) => {
  const p = plan?.published;
  if (!p) return <Pill tone="none">Not published</Pill>;
  if (p.outdated)
    return (
      <Pill tone="warn">
        <FaExclamationTriangle aria-hidden /> Changed since publishing
      </Pill>
    );
  return (
    <Pill tone="good">
      <FaCheckCircle aria-hidden /> Published
    </Pill>
  );
};

/*
  The one input that scales the whole plan. Sales target: the factor that takes the days' sales to
  the target, booked orders unchanged: (target - booked) / (expected - booked).
*/
const ScalePanel = ({ data, saving, hasEdits, onApply }) => {
  const t = data.periodTotals;
  const currency = data.currency;
  const scales = [...new Set(data.days.map((d) => d.scale))];
  const current = scales.length === 1 ? scales[0] : null;
  const [mode, setMode] = useState('value');
  const [text, setText] = useState('');
  const walkIn = t.baseValue - t.bookedValue;
  const n = Number(String(text).replace(/,/g, ''));
  const entered = text.trim() !== '' && Number.isFinite(n);
  let factor = null;
  let problem = null;
  if (entered) {
    if (mode === 'percent') factor = n / 100;
    else if (walkIn <= 0)
      problem =
        'Nothing besides booked orders is expected, so there is nothing to scale.';
    else if (n < t.bookedValue)
      problem = `Booked orders alone come to ${formatMoney(t.bookedValue, currency)}.`;
    else factor = (n - t.bookedValue) / walkIn;
    if (factor !== null && (factor < 0 || factor > 10)) {
      problem = 'Between 0% and 1000% of the expected sales.';
      factor = null;
    }
  }
  const preview = factor === null ? null : t.bookedValue + walkIn * factor;

  return (
    <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 sm:p-4 flex flex-col gap-3">
      <div>
        <h3 className="font-semibold">Scale the whole plan</h3>
        <p className="text-xs text-text-gray">
          Expected sales for{' '}
          {data.days.length > 1 ? `these ${data.days.length} days` : 'the day'}:{' '}
          {formatMoney(t.baseValue, currency)} (
          {formatMoney(t.bookedValue, currency)} of it already booked). Every
          product and everything to make follows; booked orders stay as booked.
          Now:{' '}
          <strong>
            {current === null ? 'different per day' : pctText(current)}
          </strong>{' '}
          of expected, planned sales {formatMoney(t.value, currency)}.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div
          className="flex gap-1 rounded-lg border border-gray-border p-1"
          role="group"
          aria-label="Scale by"
        >
          {[
            { key: 'value', label: 'Sales target' },
            { key: 'percent', label: 'Percentage' },
          ].map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={mode === m.key}
              onClick={() => {
                setMode(m.key);
                setText('');
              }}
              className={`px-3 py-1 rounded-md text-sm ${mode === m.key ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <label className="flex flex-col gap-1 text-sm">
          <span className="text-xs text-text-gray">
            {mode === 'value'
              ? `Sales for the ${data.days.length > 1 ? 'days' : 'day'} (${currency?.symbol || ''})`
              : '% of expected sales'}
          </span>
          <input
            type="text"
            inputMode="decimal"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              mode === 'value' ? String(Math.round(t.baseValue)) : '100'
            }
            className="rounded-lg border border-gray-border px-3 py-2 w-44"
          />
        </label>
        <button
          type="button"
          disabled={factor === null || saving || hasEdits}
          onClick={() => onApply(factor).then((ok) => ok && setText(''))}
          className="rounded-lg bg-brand-green text-white px-4 py-2 text-sm disabled:opacity-50"
        >
          Apply
        </button>
        {current !== 1 && (
          <button
            type="button"
            disabled={saving || hasEdits}
            onClick={() => onApply(1)}
            className="text-sm text-brand-blue hover:underline disabled:opacity-50"
          >
            Back to 100%
          </button>
        )}
      </div>
      {problem && (
        <p className="text-xs" style={{ color: BAD }}>
          {problem}
        </p>
      )}
      {preview !== null && !problem && (
        <p className="text-xs text-text-gray">
          {pctText(factor)} of expected: about{' '}
          {formatMoney(Math.round(preview), currency)} (products are rounded to
          whole units).
        </p>
      )}
      {hasEdits && (
        <p className="text-xs text-amber-700">
          Save or undo your product changes first.
        </p>
      )}
    </section>
  );
};

const ProductProjection = ({ filters, onLoaded }) => {
  const branch = filters.branchIds[0] || null;
  const severalBranches = filters.branchIds.length > 1;
  const [start, setStart] = useState(null); // null: the server's default (tomorrow)
  const [span, setSpan] = useState(1);
  const requestKey = JSON.stringify({ branch, start, days: span });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;
  const [dayIndex, setDayIndex] = useState(0);
  const [category, setCategory] = useState('');
  // unsaved figures: { [date]: { [product]: { units, note } | null (back to the projection) } }
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [confirm, confirmModal] = useConfirm();

  // another branch starts again (its figures are its own)
  const [editsFor, setEditsFor] = useState(branch);
  if (editsFor !== branch) {
    setEditsFor(branch);
    setEdits({});
    setMessage(null);
  }

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchProjectionService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      setData(response.data || null);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const day = data?.days[Math.min(dayIndex, (data?.days.length || 1) - 1)];
  const currency = data?.currency;
  const dayEdits = (day && edits[day.date]) || {};
  // changes on the days in view (another start keeps its own until it is back in view)
  const hasEdits = (data?.days || []).some(
    (d) => Object.keys(edits[d.date] || {}).length > 0
  );

  const categories = useMemo(
    () =>
      [
        ...new Set(
          (data?.days || []).flatMap((d) =>
            d.products.map((p) => p.category || 'Uncategorised')
          )
        ),
      ].sort(),
    [data]
  );
  // the day's products, with the ones added here and not saved yet
  const listed = new Set((day?.products || []).map((p) => p.product));
  const catalogueOf = new Map((data?.catalogue || []).map((p) => [p._id, p]));
  const pendingAdded = Object.entries(dayEdits)
    .filter(([id, change]) => change && !listed.has(id) && catalogueOf.has(id))
    .map(([id]) => ({
      product: id,
      name: catalogueOf.get(id).name,
      category: catalogueOf.get(id).category,
      projected: 0,
      low: null,
      high: null,
      booked: 0,
      override: null,
      units: 0,
      value: 0,
    }));
  const rows = [...(day?.products || []), ...pendingAdded];
  const shown = rows.filter(
    (p) => !category || (p.category || 'Uncategorised') === category
  );
  // products that can still be added to the day (by category when one is chosen)
  const addable = (data?.catalogue || []).filter(
    (p) =>
      !listed.has(p._id) &&
      !dayEdits[p._id] &&
      (!category || (p.category || 'Uncategorised') === category)
  );
  const [adding, setAdding] = useState({ product: '', units: '' });
  const addUnits = Number(adding.units);
  const canAdd =
    Boolean(adding.product) &&
    String(adding.units).trim() !== '' &&
    Number.isFinite(addUnits) &&
    addUnits > 0 &&
    addUnits <= 1e6;

  // insight and export for the page
  useEffect(() => {
    if (!data || !day) return;
    const t = data.periodTotals;
    const unpublished = data.days.filter(
      (d) => !d.plan.published || d.plan.published.outdated
    ).length;
    let insight = `${data.branch.name}: planned sales ${formatMoney(t.value, currency)} for ${data.days.length > 1 ? `${data.days.length} days from ${dayName(data.days[0])}` : dayName(data.days[0])}, from the same weekday of the last 8 weeks plus booked orders.`;
    if (day.totals.short)
      insight += ` ${dayName(day)}: short of ${day.totals.short} material(s) - order or move stock before production starts.`;
    if (unpublished)
      insight += ` ${unpublished} day(s) not yet published for production staff.`;
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: {
        title: 'Product projection',
        fileName: `product-projection_${data.branch.name}_${day.date}`,
        metadata: {
          Report: 'Product projection',
          Branch: data.branch.name,
          Day: `${day.label} ${day.date}`,
          Scale: `${pctText(day.scale)} of expected`,
          'Based on': `the same weekday of the last 8 weeks (${day.historyDays} trading day(s)), recent weeks counting more, plus booked orders`,
          Generated: new Date().toLocaleString(),
        },
        data: [
          ...day.products.map((p) => ({
            Section: 'Product',
            Name: p.name,
            Category: p.category || '',
            'Expected (projection)': p.projected,
            'Your figure': p.override ? p.override.units : '',
            Booked: p.booked,
            Plan: p.units,
            Value: p.value,
            Note: p.override?.note || '',
          })),
          ...day.make
            .filter((m) => m.quantity > 0)
            .map((m) => ({
              Section: 'Make',
              Name: m.name,
              Category: m.unit,
              'Expected (projection)': m.needed,
              'Your figure': '',
              Booked: '',
              Plan: m.quantity,
              Value: '',
              Note: m.batches
                .map(
                  (b) => `${qty(b.quantity, m.unit)} ${readyText(b.readyBy)}`
                )
                .join('; '),
            })),
          ...day.raw
            .filter((r) => r.short > 0)
            .map((r) => ({
              Section: 'Short',
              Name: r.name,
              Category: r.unit,
              'Expected (projection)': r.needed,
              'Your figure': '',
              Booked: '',
              Plan: r.short,
              Value: '',
              Note: `in stock ${qty(r.inStock, r.unit)}`,
            })),
        ],
      },
    });
  }, [data, day, currency, onLoaded]);

  const setEdit = (product, change) =>
    setEdits((prev) => {
      const forDay = { ...(prev[day.date] || {}) };
      if (change === undefined) delete forDay[product];
      else forDay[product] = change;
      return { ...prev, [day.date]: forDay };
    });

  // a day's full list of own figures: the saved ones with this screen's changes
  const overridesOf = (d) => {
    const changes = edits[d.date] || {};
    const list = new Map(
      d.products
        .filter((p) => p.override)
        .map((p) => [p.product, { product: p.product, ...p.override }])
    );
    for (const [product, change] of Object.entries(changes)) {
      if (change === null) list.delete(product);
      else
        list.set(product, {
          product,
          units: Number(change.units),
          note: change.note || '',
        });
    }
    return [...list.values()];
  };

  const invalidEdit = (data?.days || []).some((d) =>
    Object.values(edits[d.date] || {}).some(
      (c) =>
        c &&
        (String(c.units).trim() === '' ||
          !Number.isFinite(Number(c.units)) ||
          Number(c.units) < 0 ||
          Number(c.units) > 1e6)
    )
  );

  const run = async (request, done) => {
    setSaving(true);
    setMessage(null);
    const response = await request;
    setSaving(false);
    if (response.error) {
      setMessage({ error: true, text: response.error });
      return false;
    }
    done?.();
    setMessage({ error: false, text: response.message || 'Saved.' });
    setAttempt((n) => n + 1);
    return true;
  };

  const saveEdits = () => {
    const dates = data.days
      .filter((d) => Object.keys(edits[d.date] || {}).length)
      .map((d) => d.date);
    const overrides = Object.fromEntries(
      data.days
        .filter((d) => dates.includes(d.date))
        .map((d) => [d.date, overridesOf(d)])
    );
    return run(
      saveProjectionService({ branch: data.branch._id, dates, overrides }),
      () =>
        setEdits((prev) =>
          Object.fromEntries(
            Object.entries(prev).filter(([date]) => !dates.includes(date))
          )
        )
    );
  };

  const applyScale = (scale) =>
    run(
      saveProjectionService({
        branch: data.branch._id,
        dates: data.dates,
        scale: Math.round(scale * 10000) / 10000,
      })
    );

  const publish = async () => {
    const list = data.days.map(dayName).join(', ');
    const ok = await confirm({
      title: 'Publish for production staff?',
      message: `Production staff at ${data.branch.name} will see the plan for ${list} on their station, as it stands now. You can change it and publish again later.`,
      confirmText: 'Publish',
      cancelText: 'Not yet',
    });
    if (!ok) return;
    run(
      publishProjectionService({
        branch: data.branch._id,
        dates: data.dates,
      })
    );
  };

  const controls = (
    <div className="flex flex-wrap items-end gap-3 px-3 sm:px-5">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-xs text-text-gray">From</span>
        <input
          type="date"
          value={start || data?.dates[0] || ''}
          min={data?.today}
          max={data ? addDays(data.today, data.maxAhead) : undefined}
          onChange={(e) => {
            if (!e.target.value) return;
            setStart(e.target.value);
            setDayIndex(0);
          }}
          className="rounded-lg border border-gray-border px-3 py-1.5"
        />
      </label>
      <div
        className="flex gap-1 rounded-lg border border-gray-border p-1"
        role="group"
        aria-label="Days"
      >
        {SPANS.map((s) => (
          <button
            key={s.days}
            type="button"
            aria-pressed={span === s.days}
            onClick={() => {
              setSpan(s.days);
              setDayIndex(0);
            }}
            className={`px-3 py-1 rounded-md text-sm ${span === s.days ? 'bg-brand-green text-white' : 'text-text-gray hover:bg-gray-shadow10'}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-text-gray max-w-md">
        {data ? <strong>{data.branch.name}</strong> : 'One branch'}
        {severalBranches
          ? ': a plan is for one branch, so this is the first one chosen.'
          : data
            ? '. Choose another in Branches.'
            : ''}{' '}
        Up to {data?.maxAhead ?? 14} days ahead.
      </p>
    </div>
  );

  if (error && !data) {
    return (
      <div className="flex flex-col gap-4 bg-white py-5">
        {controls}
        <div className="flex flex-col items-center gap-3 py-6">
          <ErrorInterface error={error} />
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="text-brand-blue text-sm hover:underline"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
  if (!data || !day) return <Spinner />;

  const t = data.periodTotals;
  const short = day.raw.filter((r) => r.short > 0);
  const toMake = day.make.filter((m) => m.quantity > 0);
  const published = data.days.filter(
    (d) => d.plan.published && !d.plan.published.outdated
  ).length;

  return (
    <div
      className={`flex flex-col gap-4 bg-white pb-5 transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      {confirmModal}
      {controls}

      {error && (
        <p className="mx-3 sm:mx-5 text-sm" style={{ color: BAD }}>
          {error}
        </p>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-3 sm:px-5">
        <Kpi
          label="Planned sales"
          value={formatMoney(t.value, currency)}
          note={`${formatCount(t.units)} product(s) over ${data.days.length} day(s)`}
        />
        <Kpi
          label="Projection"
          value={formatMoney(t.projectedValue, currency)}
          note="what the last 8 weeks point to"
        />
        <Kpi
          label="Already booked"
          value={formatMoney(t.bookedValue, currency)}
          note="scheduled orders due on these days"
        />
        <Kpi
          label="Published"
          value={`${published} of ${data.days.length}`}
          note="day(s) production staff can see as planned"
        />
      </section>

      <ScalePanel
        key={`${data.branch._id}-${data.dates.join()}`}
        data={data}
        saving={saving}
        hasEdits={hasEdits}
        onApply={applyScale}
      />

      {/* days and publishing */}
      <section className="mx-3 sm:mx-5 flex flex-wrap items-center gap-2">
        {data.days.map((d, i) => (
          <button
            key={d.date}
            type="button"
            aria-pressed={d.date === day.date}
            onClick={() => setDayIndex(i)}
            className={`rounded-xl border px-3 py-2 text-left text-sm ${d.date === day.date ? 'border-brand-green bg-green-shadow7' : 'border-gray-border hover:bg-gray-shadow10'}`}
          >
            <span className="block font-semibold">
              {dayName(d)}
              {Object.keys(edits[d.date] || {}).length > 0 && ' •'}
            </span>
            <span className="block text-xs text-text-gray">
              {formatMoney(d.totals.value, currency, { compact: true })}
              {d.totals.short > 0 && (
                <span style={{ color: BAD }}> · {d.totals.short} short</span>
              )}
            </span>
          </button>
        ))}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {message && (
            <span
              className="text-sm"
              style={{ color: message.error ? BAD : undefined }}
            >
              {message.text}
            </span>
          )}
          {hasEdits && (
            <>
              <button
                type="button"
                onClick={() => setEdits({})}
                disabled={saving}
                className="text-sm text-brand-blue hover:underline"
              >
                Undo changes
              </button>
              <button
                type="button"
                onClick={saveEdits}
                disabled={saving || invalidEdit}
                className="rounded-lg bg-brand-green text-white px-4 py-2 text-sm disabled:opacity-50"
              >
                Save changes
              </button>
            </>
          )}
          <button
            type="button"
            onClick={publish}
            disabled={saving || hasEdits}
            title={hasEdits ? 'Save your changes first' : undefined}
            className="rounded-lg border border-brand-green text-brand-green px-4 py-2 text-sm inline-flex items-center gap-2 disabled:opacity-50"
          >
            <FaBullhorn aria-hidden />
            Publish {data.days.length > 1 ? `${data.days.length} days` : ''}
          </button>
        </div>
      </section>

      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border p-3 flex flex-wrap items-center gap-3 text-sm">
        <span className="font-semibold">
          {day.label} {bucketLabel(day.date)}
        </span>
        <PublishState plan={day.plan} />
        {day.plan.published && (
          <span className="text-xs text-text-gray">
            Version {day.plan.published.version}, {stamp(day.plan.published.at)}
            {day.plan.published.by ? ` by ${day.plan.published.by}` : ''}
          </span>
        )}
        <span className="text-xs text-text-gray">
          Scale {pctText(day.scale)} · from {day.historyDays} past {day.label}
          (s)
          {day.historyDays < 4 ? ' (few to go on: check the figures)' : ''}
        </span>
      </section>

      {/* products */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
        <div className="px-3 sm:px-4 pt-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-semibold">Products</h3>
            <p className="text-xs text-text-gray">
              Expected: the projection (range: the lowest and highest of the
              past {day.label}s) or your own figure for a special day. Plan =
              booked + (expected - booked) x {pctText(day.scale)}.
            </p>
          </div>
          {categories.length > 1 && (
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-gray-border px-2 py-1 text-sm"
              aria-label="Category"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </div>
        {shown.length === 0 ? (
          <p className="text-sm text-text-gray py-8 text-center">
            Nothing sold on past {day.label}s and nothing booked
            {category ? ` in ${category}` : ''}. Add a product below for a
            special day.
          </p>
        ) : (
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Product</th>
                <th className={`${th} text-right`}>Projection</th>
                <th className={`${th} text-right`}>Booked</th>
                <th className={`${th} text-right`}>Expected</th>
                <th className={`${th} text-left`}>Note</th>
                <th className={`${th} text-right`}>Plan</th>
                <th className={`${th} text-right`}>Value</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => {
                const change = dayEdits[p.product];
                const own =
                  change === null
                    ? null
                    : change || (p.override ? p.override : null);
                const unitsText = own
                  ? String(own.units)
                  : String(Math.round(p.projected));
                const edited = change !== undefined;
                // put in by hand: nothing sold on the weekday and nothing booked
                const byHand = !p.projected && !p.booked;
                return (
                  <tr
                    key={p.product}
                    className={`border-t border-gray-border ${edited ? 'bg-amber-50' : ''}`}
                  >
                    <td className="px-3 py-2">
                      <span className="font-medium">{p.name}</span>
                      {byHand && (
                        <span className="ml-2 text-xs text-text-gray">
                          added
                        </span>
                      )}
                      {p.category && (
                        <span className="block text-xs text-text-gray">
                          {p.category}
                        </span>
                      )}
                    </td>
                    <td className={td}>
                      {one(p.projected)}
                      {p.low !== null && (
                        <span className="block text-xs text-text-gray">
                          {one(p.low)} - {one(p.high)}
                        </span>
                      )}
                    </td>
                    <td className={td}>{p.booked ? one(p.booked) : '-'}</td>
                    <td className={td}>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={unitsText}
                        aria-label={`Expected ${p.name}`}
                        onChange={(e) =>
                          setEdit(p.product, {
                            units: e.target.value,
                            note: own?.note || '',
                          })
                        }
                        className={`w-20 rounded-md border px-2 py-1 text-right ${own ? 'border-brand-green font-semibold' : 'border-gray-border'}`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={120}
                          value={own?.note || ''}
                          disabled={!own}
                          placeholder={own ? 'e.g. school event' : ''}
                          aria-label={`Note for ${p.name}`}
                          onChange={(e) =>
                            setEdit(p.product, {
                              units: own.units,
                              note: e.target.value,
                            })
                          }
                          className="w-40 rounded-md border border-gray-border px-2 py-1 disabled:bg-transparent disabled:border-transparent"
                        />
                        {(own || edited) && (
                          <button
                            type="button"
                            title={
                              byHand
                                ? 'Take off the day'
                                : 'Back to the projection'
                            }
                            aria-label={
                              byHand
                                ? `Take ${p.name} off the day`
                                : `Back to the projection for ${p.name}`
                            }
                            onClick={() =>
                              setEdit(p.product, p.override ? null : undefined)
                            }
                            className="text-text-gray hover:text-brand-blue"
                          >
                            <FaUndo aria-hidden />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className={`${td} font-semibold`}>
                      {edited ? '…' : formatCount(p.units)}
                    </td>
                    <td className={td}>
                      {edited ? '…' : formatMoney(p.value, currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-gray-border font-semibold">
                <td className="px-3 py-2">Total</td>
                <td className={td}>
                  {formatMoney(day.totals.projectedValue, currency)}
                </td>
                <td className={td}>
                  {formatMoney(day.totals.bookedValue, currency)}
                </td>
                <td className={td}>
                  {formatMoney(day.totals.baseValue, currency)}
                </td>
                <td />
                <td className={td}>{formatCount(day.totals.units)}</td>
                <td className={td}>
                  {formatMoney(day.totals.value, currency)}
                </td>
              </tr>
            </tfoot>
          </table>
        )}
        {addable.length > 0 && (
          <div className="border-t border-gray-border px-3 py-3 flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-xs text-text-gray">
                Add a product to {dayName(day)}
              </span>
              <select
                value={adding.product}
                onChange={(e) =>
                  setAdding((a) => ({ ...a, product: e.target.value }))
                }
                className="rounded-lg border border-gray-border px-2 py-1.5 min-w-56"
              >
                <option value="">Choose a product</option>
                {addable.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                    {p.category && !category ? ` (${p.category})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-xs text-text-gray">Expected sales</span>
              <input
                type="number"
                min={1}
                step={1}
                value={adding.units}
                onChange={(e) =>
                  setAdding((a) => ({ ...a, units: e.target.value }))
                }
                className="w-24 rounded-lg border border-gray-border px-2 py-1.5 text-right"
              />
            </label>
            <button
              type="button"
              disabled={!canAdd}
              onClick={() => {
                setEdit(adding.product, {
                  units: Math.round(addUnits),
                  note: '',
                });
                setAdding({ product: '', units: '' });
              }}
              className="rounded-lg border border-brand-green text-brand-green px-3 py-1.5 text-sm disabled:opacity-50"
            >
              Add
            </button>
            <p className="text-xs text-text-gray basis-full">
              For a product not usually sold on {day.label}s. It is planned at
              its shelf price, with its recipe as it is (no options).
            </p>
          </div>
        )}
        {Object.keys(dayEdits).length > 0 && (
          <p className="px-3 py-2 text-xs text-amber-700">
            Save to see the plan, what to make and what is short with your
            figures.
          </p>
        )}
      </section>

      {/* what to make */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
        <div className="px-3 sm:px-4 pt-3">
          <h3 className="font-semibold">What to make</h3>
          <p className="text-xs text-text-gray">
            Prepared materials the plan needs, less the usable stock (not
            expired by the time it is needed). Batches follow shelf life and the
            hours the products sell; an ingredient is ready an hour before what
            it goes into. Hours in {data.timezone} time.
          </p>
        </div>
        {toMake.length === 0 ? (
          <p className="text-sm text-text-gray py-6 text-center">
            Nothing to make: stock covers the plan.
          </p>
        ) : (
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Material</th>
                <th className={`${th} text-right`}>Needed</th>
                <th className={`${th} text-right`}>From stock</th>
                <th className={`${th} text-right`}>Make</th>
                <th className={`${th} text-left`}>Batches</th>
              </tr>
            </thead>
            <tbody>
              {toMake.map((m) => (
                <tr key={m.material} className="border-t border-gray-border">
                  <td className="px-3 py-2 font-medium">{m.name}</td>
                  <td className={td}>{qty(m.needed, m.unit)}</td>
                  <td className={td}>{qty(m.fromStock, m.unit)}</td>
                  <td className={`${td} font-semibold`}>
                    {qty(m.quantity, m.unit)}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {m.batches.map((b, i) => (
                        <Pill key={i} tone="none">
                          {qty(b.quantity, m.unit)} {readyText(b.readyBy)}
                        </Pill>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* raw materials and packaging */}
      <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
        <div className="px-3 sm:px-4 pt-3">
          <h3 className="font-semibold">
            Stock check{' '}
            {short.length > 0 && (
              <span style={{ color: BAD }}>
                <FaExclamationTriangle className="inline" aria-hidden />{' '}
                {short.length} short
              </span>
            )}
          </h3>
          <p className="text-xs text-text-gray">
            Raw materials and packaging for the plan (and for what is made)
            against the branch&apos;s usable stock on the day.
          </p>
        </div>
        {day.raw.length === 0 ? (
          <p className="text-sm text-text-gray py-6 text-center">
            No raw materials needed.
          </p>
        ) : (
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Material</th>
                <th className={`${th} text-right`}>Needed</th>
                <th className={`${th} text-right`}>In stock</th>
                <th className={`${th} text-right`}>Short</th>
              </tr>
            </thead>
            <tbody>
              {day.raw.map((r) => (
                <tr key={r.material} className="border-t border-gray-border">
                  <td className="px-3 py-2">
                    <span className="font-medium">{r.name}</span>
                    {r.packaging && (
                      <span className="ml-2 text-xs text-text-gray">
                        packaging
                      </span>
                    )}
                  </td>
                  <td className={td}>{qty(r.needed, r.unit)}</td>
                  <td className={td}>{qty(r.inStock, r.unit)}</td>
                  <td
                    className={`${td} font-semibold`}
                    style={{ color: r.short > 0 ? BAD : undefined }}
                  >
                    {r.short > 0 ? qty(r.short, r.unit) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* how past plans did */}
      {data.accuracy.length > 0 && (
        <section className="mx-3 sm:mx-5 rounded-xl border border-gray-border overflow-x-auto">
          <div className="px-3 sm:px-4 pt-3">
            <h3 className="font-semibold">How the last plans did</h3>
            <p className="text-xs text-text-gray">
              Published plans of the last 14 days against units sold. Off: how
              far each was from what sold.
            </p>
          </div>
          <table className="w-full text-sm mt-2">
            <thead className="bg-gray-shadow10">
              <tr>
                <th className={`${th} text-left`}>Day</th>
                <th className={`${th} text-right`}>Projection</th>
                <th className={`${th} text-right`}>Planned</th>
                <th className={`${th} text-right`}>Sold</th>
                <th className={`${th} text-right`}>Projection off</th>
                <th className={`${th} text-right`}>Plan off</th>
              </tr>
            </thead>
            <tbody>
              {data.accuracy.map((a) => (
                <tr key={a.date} className="border-t border-gray-border">
                  <td className="px-3 py-2 font-medium">
                    {bucketLabel(a.date)}
                  </td>
                  <td className={td}>{one(a.projected)}</td>
                  <td className={td}>{formatCount(a.planned)}</td>
                  <td className={td}>{formatCount(a.sold)}</td>
                  <td className={td}>
                    {a.projectedOff === null ? '-' : `${one(a.projectedOff)}%`}
                  </td>
                  <td className={td}>
                    {a.plannedOff === null ? '-' : `${one(a.plannedOff)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
};

export default ProductProjection;
