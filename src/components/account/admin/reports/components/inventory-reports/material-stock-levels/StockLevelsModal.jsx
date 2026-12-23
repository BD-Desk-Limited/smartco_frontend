'use client';
import React, { useEffect, useState } from 'react';
import {
  FaBell,
  FaLock,
  FaPen,
  FaPlus,
  FaTimes,
  FaTrash,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import useEscapeToClose from '../../../../ui/useEscapeToClose';
import {
  fetchStockLevelSettingsService,
  saveStockLevelSettingsService,
} from '@/services/reportServices';

/*
  "Configure status levels": the stock levels of all materials / all products (item null), or of
  one item (the pencil on its status). A level: a name, a colour, "up to N stock days" (or, for one
  item, "up to N left" in its unit: measure 'quantity', for fast movers made and sold within
  hours), whether it alerts (notifies the branch's managers and stock admins, and shows on the
  dashboard), and the branches it applies to (none ticked = all). The levels being edited share one
  measure. An item's own levels replace the levels for all at the branches they cover. Changes are
  kept here until Save.
*/
const KIND_WORDS = {
  material: { all: 'all materials', one: 'material' },
  product: { all: 'all products', one: 'product' },
};
const EMPTY_LEVEL = {
  name: '',
  colour: '#9B1C1C',
  measure: 'days',
  stockDays: 3,
  quantity: '',
  alert: false,
  branches: [],
};
const isQuantity = (l) => l?.measure === 'quantity';
const figureOf = (l) => Number(isQuantity(l) ? l.quantity : l.stockDays);
const byDays = (levels) =>
  [...levels].sort((a, b) => figureOf(a) - figureOf(b));
// "≤ 5 days", "14+ days", "≤ 20 trays"
const figureText = (level, last, unit) => {
  const n = isQuantity(level) ? level.quantity : level.stockDays;
  const what = isQuantity(level) ? unit || 'left' : 'days';
  return last ? `${n}+ ${what}` : `≤ ${n} ${what}`;
};

export const LevelPill = ({ level, className = '' }) => (
  <span
    className={`inline-flex items-center justify-center rounded-md px-3 py-1 text-xs font-semibold uppercase text-white min-w-20 ${className}`}
    style={{ backgroundColor: level?.colour || '#6B7280' }}
  >
    {level?.name || '—'}
  </span>
);

const strip = (l) => ({
  name: l.name,
  colour: l.colour,
  measure: isQuantity(l) ? 'quantity' : 'days',
  ...(isQuantity(l)
    ? { quantity: Number(l.quantity) }
    : { stockDays: Number(l.stockDays) }),
  alert: Boolean(l.alert),
  branches: l.branches || [],
});

/*
  mine: the levels this person can change (all of them for an admin; a manager's own, for their
  branches); locked: levels they can only see (set by an admin, or covering other branches too);
  showing: what applies now when they have none of their own (an item without its own levels: the
  levels for all; nothing set: the standard levels).
*/
const StockLevelsModal = ({
  kind,
  item = null,
  branches = [],
  onClose,
  onSaved,
}) => {
  const words = KIND_WORDS[kind];
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [mine, setMine] = useState(null); // the draft being edited
  const [locked, setLocked] = useState([]);
  const [showing, setShowing] = useState([]);
  const [hadMine, setHadMine] = useState(false); // saved levels of theirs to remove
  const [editing, setEditing] = useState(null); // { index (-1: new), level }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  useEscapeToClose(onClose, !saving);

  useEffect(() => {
    let live = true;
    fetchStockLevelSettingsService({ kind, item: item?._id }).then(
      (response) => {
        if (!live) return;
        if (response.error) {
          setLoadError(response.error);
          return;
        }
        const data = response.data;
        const saved = item ? data.own : data.all; // this set's levels, if any
        const fallback = item ? data.all || data.defaults : data.defaults;
        const own = (saved || []).filter((l) => l.editable);
        setSettings(data);
        setLocked(byDays((saved || []).filter((l) => !l.editable)));
        setShowing(byDays(saved ? [] : fallback));
        setHadMine(own.length > 0);
        // an admin edits the standard levels straight away (they become the company's)
        setMine(
          byDays(own.length || data.branchScope || item ? own : data.defaults)
        );
      }
    );
    return () => {
      live = false;
    };
  }, [kind, item]);

  const canEdit = Boolean(settings?.canEdit);
  const isManager = Boolean(settings?.branchScope);
  const allLabel = isManager ? 'All my branches' : 'All branches';
  const editable = canEdit && mine?.length > 0;
  const unit = item?.unit || (kind === 'product' ? 'units' : '');
  // the levels being edited share one measure: switching keeps each figure, now in the new measure
  const measure = isQuantity(mine?.[0]) ? 'quantity' : 'days';
  const switchMeasure = (next) =>
    setMine((prev) =>
      byDays(
        prev.map((l) => ({
          ...l,
          measure: next,
          stockDays:
            next === 'days' ? (l.stockDays ?? l.quantity) : l.stockDays,
          quantity:
            next === 'quantity' ? (l.quantity ?? l.stockDays) : l.quantity,
        }))
      )
    );
  // nothing of theirs yet: start from what applies now
  const start = () =>
    setMine(
      byDays(
        (locked.length ? locked : showing).map((l) => ({
          ...strip(l),
          // a manager's copy covers their branches (none = all of theirs)
          branches: isManager ? [] : l.branches || [],
        }))
      )
    );

  const branchNames = (ids) =>
    !ids?.length
      ? allLabel
      : ids
          .map((id) => branches.find((b) => b._id === id)?.name)
          .filter(Boolean)
          .join(', ') || 'Other branches';

  const save = async (next) => {
    setSaving(true);
    setError(null);
    const response = await saveStockLevelSettingsService({
      kind,
      item: item?._id || null,
      levels: next,
    });
    setSaving(false);
    if (response.error) {
      setError(response.error);
      return;
    }
    onSaved?.(response.message);
    onClose();
  };

  const putLevel = () => {
    const { index, level } = editing;
    const name = level.name.trim();
    const figure = Number(isQuantity(level) ? level.quantity : level.stockDays);
    if (!name) return setError('Give the level a name.');
    if (level[isQuantity(level) ? 'quantity' : 'stockDays'] === '') {
      return setError(
        isQuantity(level) ? 'Give the quantity.' : 'Give the stock days.'
      );
    }
    if (!Number.isFinite(figure) || figure < 0) {
      return setError(
        isQuantity(level)
          ? 'The quantity must be 0 or more.'
          : 'Stock days must be 0 or more.'
      );
    }
    setError(null);
    const clean = {
      ...level,
      name,
      ...(isQuantity(level) ? { quantity: figure } : { stockDays: figure }),
    };
    setMine((prev) =>
      byDays(
        index === -1
          ? [...prev, clean]
          : prev.map((l, i) => (i === index ? clean : l))
      )
    );
    setEditing(null);
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/50 flex items-center justify-center p-4"
      onClick={() => !saving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-levels-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-5 flex flex-col gap-4 text-text-black"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="stock-levels-title" className="text-base font-bold uppercase">
            {editing
              ? `Status level for ${item ? item.name : words.all}`
              : `Configure status levels for ${item ? item.name : words.all}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 text-text-gray hover:text-text-black"
          >
            <FaTimes />
          </button>
        </div>

        {loadError ? (
          <p className="text-sm text-error">{loadError}</p>
        ) : !mine ? (
          <Spinner />
        ) : editing ? (
          <LevelForm
            level={editing.level}
            unit={unit}
            branches={branches}
            allLabel={allLabel}
            onChange={(level) => setEditing((e) => ({ ...e, level }))}
            onCancel={() => {
              setEditing(null);
              setError(null);
            }}
            onDone={putLevel}
            error={error}
          />
        ) : (
          <>
            <p className="text-sm text-text-gray">
              Set how the stock of{' '}
              {item ? <strong>{item.name}</strong> : words.all} is described, by
              how many days it will last at the current rate of use
              {item
                ? ', or by how much is left (for fast movers made and sold within hours; expired stock still counts until it is recorded as waste)'
                : ''}
              . Levels with <FaBell className="inline text-xs" /> alert the
              branch&apos;s managers and stock admins, and show on the
              dashboard. Levels set for a branch take that branch over from the
              levels for all branches.
              {isManager &&
                ' You can set levels for your own branches; the others are set by an admin.'}
            </p>

            {editable ? (
              <div className="flex flex-col gap-2">
                {isManager && (
                  <h3 className="text-sm font-semibold">
                    Your branches&apos; levels
                  </h3>
                )}
                {item && (
                  <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <legend className="sr-only">Measure by</legend>
                    <span className="font-medium">Measure by:</span>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={measure === 'days'}
                        onChange={() => switchMeasure('days')}
                      />
                      Days of stock left
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="radio"
                        checked={measure === 'quantity'}
                        onChange={() => switchMeasure('quantity')}
                      />
                      Quantity left{unit ? ` (${unit})` : ''}
                    </label>
                  </fieldset>
                )}
                <LevelTable
                  list={mine}
                  unit={unit}
                  branchNames={branchNames}
                  onEdit={(index, level) => {
                    setError(null);
                    setEditing({ index, level: { ...level } });
                  }}
                  onRemove={(index) =>
                    setMine((prev) => prev.filter((_, i) => i !== index))
                  }
                />
                {mine.length < 10 && (
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setEditing({
                        index: -1,
                        level: {
                          ...EMPTY_LEVEL,
                          measure,
                          ...(measure === 'quantity'
                            ? { stockDays: undefined }
                            : {}),
                        },
                      });
                    }}
                    aria-label="Add a level"
                    className="self-center w-9 h-9 rounded-full bg-gray-shadow5 text-white flex items-center justify-center hover:bg-gray-shadow4"
                  >
                    <FaPlus />
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-sm text-blue-900 flex flex-col gap-2">
                <span>
                  {isManager
                    ? `Your branches use the levels below${item ? ` for this ${words.one}` : ''}.`
                    : `This ${words.one} uses the levels for ${words.all}${settings.all ? '' : ' (the standard levels)'}.`}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={start}
                    className="self-start px-3 py-1.5 rounded-md bg-brand-blue text-white text-xs hover:bg-blue-shadow5"
                  >
                    {isManager
                      ? 'Set levels for my branches'
                      : 'Give it its own levels'}
                  </button>
                )}
              </div>
            )}

            {(locked.length > 0 || (!editable && showing.length > 0)) && (
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold text-text-gray">
                  {locked.length
                    ? 'Set by an admin (or for other branches too)'
                    : 'Applying now'}
                </h3>
                <LevelTable
                  list={locked.length ? locked : showing}
                  unit={unit}
                  branchNames={branchNames}
                />
              </div>
            )}

            <p className="text-xs text-text-gray">
              An item is in the first level its days left (or, by quantity, what
              is left) fit under. The last level also takes anything above it,
              and, by days, items that were not used in the period.
            </p>

            {error && <p className="text-sm text-error">{error}</p>}

            <div className="flex flex-wrap justify-end gap-2">
              {canEdit && hadMine && (item || isManager) && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => save(null)}
                  className="px-4 py-2 rounded-md text-sm text-brand-blue hover:underline disabled:opacity-50"
                >
                  {isManager
                    ? 'Remove my branches’ levels'
                    : `Use the levels for ${words.all}`}
                </button>
              )}
              {canEdit && !isManager && !item && settings.all && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => save(null)}
                  className="px-4 py-2 rounded-md text-sm text-brand-blue hover:underline disabled:opacity-50"
                >
                  Back to the standard levels
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="px-4 py-2 rounded-md text-sm bg-gray-shadow5 text-white hover:bg-gray-shadow4 disabled:opacity-50"
              >
                {editable ? 'Cancel' : 'Close'}
              </button>
              {editable && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => save(mine.map(strip))}
                  className="px-5 py-2 rounded-md text-sm bg-brand-green text-white hover:bg-green-shadow1 disabled:opacity-50"
                >
                  {saving ? 'Saving…' : 'Save'}
                </button>
              )}
            </div>
            {!canEdit && (
              <p className="text-xs text-text-gray">
                Changing these needs{' '}
                {kind === 'product' ? 'Products' : 'Materials'} Management
                access.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// a list of levels; onEdit / onRemove given: they can be changed, else each shows a lock
const LevelTable = ({ list, unit, branchNames, onEdit, onRemove }) => {
  const actions = Boolean(onEdit);
  return (
    <div className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 gap-y-3">
      <span className="text-sm font-semibold">Stock level class</span>
      <span className="text-sm font-semibold">
        {isQuantity(list[0]) ? 'Quantity left' : 'Stock days'}
      </span>
      <span className="text-sm font-semibold text-right">
        {actions ? 'Action' : ''}
      </span>
      {list.map((level, index) => (
        <React.Fragment key={`${level.name}-${index}`}>
          <span className="flex flex-col gap-0.5 min-w-0">
            <span className="flex items-center gap-2">
              <LevelPill level={level} />
              {level.alert && (
                <FaBell
                  className="text-amber-600 text-xs"
                  title="Alerts"
                  aria-label="Alerts"
                />
              )}
            </span>
            <span className="text-[11px] text-text-gray truncate">
              {branchNames(level.branches)}
            </span>
          </span>
          <span className="rounded-md border border-gray-border px-3 py-1.5 text-sm text-center whitespace-nowrap">
            {figureText(level, index === list.length - 1, unit)}
          </span>
          <span className="flex items-center justify-end gap-1">
            {actions ? (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(index, level)}
                  aria-label={`Edit ${level.name}`}
                  className="p-2 text-text-gray hover:text-brand-blue"
                >
                  <FaPen className="text-xs" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(index)}
                  disabled={list.length === 1}
                  aria-label={`Remove ${level.name}`}
                  className="p-2 text-text-gray hover:text-error disabled:opacity-30"
                >
                  <FaTrash className="text-xs" />
                </button>
              </>
            ) : (
              <FaLock
                className="text-text-gray text-xs mr-2"
                title="You cannot change this level"
                aria-label="Locked"
              />
            )}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
};

// one level: name, colour, stock days, alert, branches (none = all)
const LevelForm = ({
  level,
  unit,
  branches,
  allLabel = 'All branches',
  onChange,
  onCancel,
  onDone,
  error,
}) => {
  const set = (patch) => onChange({ ...level, ...patch });
  const all = !level.branches?.length;
  const toggleBranch = (id) =>
    set({
      branches: level.branches.includes(id)
        ? level.branches.filter((b) => b !== id)
        : [...level.branches, id],
    });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onDone();
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-3 items-end">
        <label className="flex flex-col gap-1 text-sm">
          Enter class name
          <input
            value={level.name}
            onChange={(e) => set({ name: e.target.value })}
            maxLength={40}
            placeholder="e.g. Critically Low"
            className="h-10 rounded-md border border-gray-border px-3"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Select colour
          <input
            type="color"
            value={level.colour}
            onChange={(e) => set({ colour: e.target.value })}
            className="h-10 w-14 rounded-md border border-gray-border p-1 cursor-pointer"
          />
        </label>
        {isQuantity(level) ? (
          <label className="flex flex-col gap-1 text-sm">
            Up to (left)
            <span className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                step="any"
                value={level.quantity ?? ''}
                onChange={(e) => set({ quantity: e.target.value })}
                className="h-10 w-24 rounded-md border border-gray-border px-2"
              />
              {unit}
            </span>
          </label>
        ) : (
          <label className="flex flex-col gap-1 text-sm">
            Stock days
            <span className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={3650}
                step="any"
                value={level.stockDays ?? ''}
                onChange={(e) => set({ stockDays: e.target.value })}
                className="h-10 w-20 rounded-md border border-gray-border px-2"
              />
              Days
            </span>
          </label>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={Boolean(level.alert)}
          onChange={(e) => set({ alert: e.target.checked })}
        />
        Alert me: notify the branch&apos;s managers and stock admins, and show
        it on the dashboard
      </label>

      <fieldset className="flex flex-col gap-1 text-sm">
        <legend className="mb-1">Select branch(es) this applies to:</legend>
        <label className="flex items-center justify-between gap-2 rounded-md border border-gray-border px-3 py-2">
          {allLabel}
          <input
            type="checkbox"
            checked={all}
            onChange={() => set({ branches: [] })}
          />
        </label>
        {branches.map((b) => (
          <label
            key={b._id}
            className="flex items-center justify-between gap-2 rounded-md border border-gray-border px-3 py-2"
          >
            {b.name}
            <input
              type="checkbox"
              checked={level.branches.includes(b._id)}
              onChange={() => toggleBranch(b._id)}
            />
          </label>
        ))}
      </fieldset>

      {error && <p className="text-sm text-error">{error}</p>}

      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2 rounded-md text-sm bg-gray-shadow5 text-white hover:bg-gray-shadow4"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded-md text-sm bg-brand-green text-white hover:bg-green-shadow1"
        >
          Done
        </button>
      </div>
    </form>
  );
};

export default StockLevelsModal;
