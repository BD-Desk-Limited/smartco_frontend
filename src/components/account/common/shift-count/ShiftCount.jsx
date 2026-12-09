'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Spinner from '@/components/account/common/Spinner';
import CountCard, {
  figureKey,
  figureTotal,
} from '@/components/account/common/stock-take/CountCard';
import {
  MaterialPicker,
  useMaterials,
} from '@/components/account/common/shift-issues/ShiftIssues';
import {
  fetchShiftCountService,
  saveShiftCountsService,
  startShiftCountService,
} from '@/services/shiftServices';
import { fetchCountListsService } from '@/services/stockSetupServices';
import StationPicker, { useChosenStation } from './StationPicker';

/*
  The shift count: what is left at each work station. A manager starts it whenever they like, even
  while selling, so production staff count what they are done with early (optionally from a count
  list); then staff on the shift and managers count, one work station at a
  time, a figure per material (packs + loose). Figures save on their own as they are typed. Nothing
  is posted: the count closes the shift, and a stock take can take its figures as its WIP count.
    shiftId, branch
    manager: may start the count (My shifts)
    onChanged: after the count starts or a figure saves (to refresh the review)
*/
const SAVE_AFTER_MS = 800;
const btn = 'h-9 px-3 rounded-md text-sm font-semibold disabled:opacity-50';
const field =
  'h-9 rounded-md border border-gray-border px-2 text-sm bg-white text-text-black';

const figureOf = (line) => ({
  packs: Object.fromEntries((line.packs || []).map((p) => [p.packId, p.count])),
  packQuantity: Object.fromEntries(
    (line.packs || []).map((p) => [p.packId, p.quantity])
  ),
  loose: line.loose ?? '',
  countedBy: line.countedBy?.name || '',
});
const figuresOf = (counts) =>
  Object.fromEntries(
    counts.map((l) => [figureKey(l.area, l.material, null), figureOf(l)])
  );

const StartCount = ({ shiftId, branch, onStarted }) => {
  const [lists, setLists] = useState(null);
  const [list, setList] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!branch) return undefined;
    let live = true;
    fetchCountListsService(branch).then((r) => {
      if (live) setLists(r.data || []);
    });
    return () => {
      live = false;
    };
  }, [branch]);
  const start = async () => {
    setBusy(true);
    setError('');
    const r = await startShiftCountService(shiftId, list || null);
    setBusy(false);
    if (r.error) setError(r.error);
    else onStarted();
  };
  return (
    <div className="flex flex-col gap-2 rounded-lg bg-white border border-gray-border p-3 text-sm text-text-black">
      <p>
        Count what is left at the work stations. It can start while sales are
        still open, so staff count what they are done with early. Nothing is
        posted: the count closes the shift and can feed the next stock take.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-text-gray">What to count</span>
          <select
            value={list}
            onChange={(e) => setList(e.target.value)}
            className={field}
          >
            <option value="">Everything the shift used</option>
            {(lists || []).map((l) => (
              <option key={l._id} value={l._id}>
                Count list: {l.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={start}
          disabled={busy}
          className={`${btn} bg-brand-blue text-white`}
        >
          {busy ? 'Starting…' : 'Start the count'}
        </button>
      </div>
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
};

const ShiftCount = ({ shiftId, branch, manager = false, onChanged, dark }) => {
  const [data, setData] = useState({
    key: null,
    sheet: null,
    figures: {},
    error: null,
  });
  const [tick, setTick] = useState(0);
  // staff are asked where they are counting (remembered for the shift, with the opening stock)
  const [area, setArea] = useChosenStation(shiftId, !manager);
  const [term, setTerm] = useState('');
  const [adding, setAdding] = useState(false);
  const [extra, setExtra] = useState([]); // materials added here, not on the sheet yet
  const [error, setError] = useState('');
  const timers = useRef({});
  const options = useMaterials(shiftId, adding);

  useEffect(() => {
    if (!shiftId) return undefined;
    let live = true;
    fetchShiftCountService(shiftId).then((r) => {
      if (!live) return;
      setData({
        key: shiftId,
        sheet: r.data || null,
        figures: figuresOf(r.data?.counts || []),
        error: r.error || null,
      });
    });
    return () => {
      live = false;
    };
  }, [shiftId, tick]);

  useEffect(() => {
    const pending = timers.current;
    return () => Object.values(pending).forEach(clearTimeout);
  }, []);

  const save = useCallback(
    async (key, areaId, material, figure) => {
      const total = figureTotal(figure, material.packs);
      const line =
        total === null
          ? { area: areaId, material: material._id, remove: true }
          : {
              area: areaId,
              material: material._id,
              packs: Object.entries(figure.packs || {})
                .filter(([, c]) => c !== '' && c !== null && Number(c) > 0)
                .map(([packId, c]) => ({ packId, count: Number(c) })),
              loose: figure.loose === '' ? 0 : Number(figure.loose || 0),
            };
      const r = await saveShiftCountsService(shiftId, [line]);
      const rejected = r.data?.rejected?.[0];
      if (r.error || rejected) {
        setError(
          `${material.name}: ${r.error || rejected.message} The figure was not saved.`
        );
        return;
      }
      const saved = r.data.saved[0];
      setData((d) => {
        const current = d.figures[key];
        if (!current || current.version !== figure.version) return d; // typed again since
        return {
          ...d,
          figures: {
            ...d.figures,
            [key]: saved?.removed
              ? {}
              : {
                  ...current,
                  pending: false,
                  countedBy: saved?.countedBy?.name,
                },
          },
        };
      });
      onChanged?.();
    },
    [shiftId, onChanged]
  );

  const sheet = data.key === shiftId ? data.sheet : null;
  if (data.key !== shiftId) return <Spinner />;
  if (data.error) return <p className="text-sm text-red-600">{data.error}</p>;

  if (sheet.status !== 'counting') {
    if (!manager) {
      return (
        <p className={`text-sm ${dark ? 'opacity-80' : 'text-text-gray'}`}>
          The shift count has not started. A manager starts it.
        </p>
      );
    }
    return (
      <StartCount
        shiftId={shiftId}
        branch={branch}
        onStarted={() => {
          setTick((t) => t + 1);
          onChanged?.();
        }}
      />
    );
  }

  if (!sheet.areas.length) {
    return (
      <p className="text-sm rounded-lg bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2">
        There are no work stations at this branch to count. A manager adds one
        under Reports › Stock reconciliation › Storage areas (kind: work
        station).
      </p>
    );
  }

  const current = sheet.areas.some((a) => a._id === area) ? area : null;
  const materials = [
    ...sheet.materials,
    ...extra.filter((m) => !sheet.materials.some((s) => s._id === m._id)),
  ];
  const t = term.trim().toLowerCase();
  const shown = materials.filter((m) => !t || m.name.toLowerCase().includes(t));
  const countedAt = (areaId) =>
    materials.filter(
      (m) =>
        figureTotal(data.figures[figureKey(areaId, m._id, null)], m.packs) !==
        null
    ).length;
  const elsewhere = (m) => {
    const names = sheet.areas
      .filter(
        (a) =>
          a._id !== current &&
          figureTotal(data.figures[figureKey(a._id, m._id, null)], m.packs) !==
            null
      )
      .map((a) => a.name)
      .join(', ');
    return names ? `at ${names}` : '';
  };

  const change = (m) => (key, figure) => {
    const next = {
      ...figure,
      pending: true,
      version: (data.figures[key]?.version || 0) + 1,
    };
    setData((d) => ({ ...d, figures: { ...d.figures, [key]: next } }));
    setError('');
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => {
      delete timers.current[key];
      save(key, current, m, next);
    }, SAVE_AFTER_MS);
  };

  return (
    <div className="flex flex-col gap-3">
      <p className={`text-xs ${dark ? 'opacity-80' : 'text-text-gray'}`}>
        {sheet.listName ? `Count list: ${sheet.listName}. ` : ''}
        Choose the work station you are counting, then enter what is there.
        Figures save on their own.
      </p>
      <StationPicker
        stations={sheet.areas.map((a) => {
          const n = countedAt(a._id);
          return {
            value: a._id,
            label: `${a.name}${n ? ` · ${n} counted` : ''}`,
          };
        })}
        value={current || ''}
        onChange={setArea}
        label="Where are you counting?"
        dark={dark}
      />
      {!current ? (
        <p className={`text-sm ${dark ? 'opacity-80' : 'text-text-gray'}`}>
          Choose your station to start counting.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Find a material"
              aria-label="Find a material"
              className={`${field} flex-1 min-w-40`}
            />
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className={`${btn} bg-white text-brand-blue border border-brand-blue`}
            >
              {adding ? 'Done adding' : 'Add a material'}
            </button>
          </div>
          {adding && (
            <div className="flex flex-col gap-1">
              <MaterialPicker
                materials={options.filter(
                  (o) => !materials.some((m) => m._id === o._id)
                )}
                value=""
                onChange={(id) => {
                  const m = options.find((o) => o._id === id);
                  if (!m) return;
                  setExtra((list) => [
                    ...list,
                    { ...m, category: '', packs: [], batches: [] },
                  ]);
                  setTerm(m.name);
                }}
              />
              <span
                className={`text-[11px] ${dark ? 'opacity-70' : 'text-text-gray'}`}
              >
                Something here that is not on the list? Add it and count it.
              </span>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className="flex flex-col gap-2">
            {shown.map((m) => {
              const key = figureKey(current, m._id, null);
              return (
                <CountCard
                  key={key}
                  material={m}
                  area={current}
                  figures={data.figures}
                  onChange={change(m)}
                  onClear={() => change(m)(key, {})}
                  elsewhere={elsewhere(m)}
                  readOnly={!sheet.canCount}
                  wip
                />
              );
            })}
            {!shown.length && (
              <p
                className={`text-sm ${dark ? 'opacity-80' : 'text-text-gray'}`}
              >
                {t ? 'No material matches.' : 'Nothing to count yet.'}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default ShiftCount;
