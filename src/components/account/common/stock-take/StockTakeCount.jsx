'use client';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FaArrowLeft,
  FaBarcode,
  FaCamera,
  FaChevronLeft,
  FaChevronRight,
  FaCloudUploadAlt,
  FaLayerGroup,
  FaList,
  FaRegSquare,
  FaSearch,
  FaTrashAlt,
  FaWifi,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import CameraScanner from '@/components/account/common/CameraScanner';
import { cameraAvailable } from '@/utilities/barcodeReader';
import {
  cancelStockTakeService,
  fetchCountSheetService,
  fetchMaterialBatchesService,
  fetchSheetService,
  finishCountingService,
  readSheetService,
  removeSheetService,
  removeStockTakeAreaService,
  reopenCountingService,
  restoreStockTakeAreaService,
  sheetMessageService,
  submitSheetService,
} from '@/services/stockTakeServices';
import { lookupMaterialBarcodeService } from '@/services/stockSetupServices';
import { useAccountArea } from '@/utilities/accountArea';
import useCountQueue, { queueId, queuedFigures } from './useCountQueue';
import { SheetTrail, StaffCounts, StatusChip } from './StaffSheets';
import { MentionField } from '@/components/account/common/messages/MentionInput';
import StockTakeReview from './StockTakeReview';
import FromShiftClosing from './FromShiftClosing';
import CountCard, {
  NONE,
  figureKey,
  figureTotal,
  fmt,
  inputId,
} from './CountCard';
import { useConfirm } from '@/components/account/common/ConfirmModal';

/*
  Counting a stock take, on any device:
    - storage areas in walk order (tabs); each lists what is kept there (learnt from earlier
      counts), and anything can be added by scanning or from "Not counted yet" / "All materials"
    - a figure per batch: packs + loose (2 x Box of 120 + 15). Saved as it is typed, kept on the
      device when offline and sent when the connection returns (useCountQueue)
    - scanning: a barcode scanner types into the scan box; the camera reads codes too.
        Scan, then type: the scan finds the item and the cursor goes to its box; type the figure,
          press Enter and the cursor is back in the scan box
        Scan to add 1: each scan adds one (a box barcode adds one box) to the ticked batch
    - phones: one item at a time with Previous / Next; larger screens: the whole list
    - several people can count at once (others' figures appear every 30 seconds)
  In a store, bulk is counted per batch; at a work station what is in use (WIP) per material.
  A material can be counted in several areas; "All areas" adds each one up across them. A card's
  figures can be cleared (back to not counted), and an area with nothing counted taken off the
  stock take (and put back).
  Blind stock takes never show what the system expects.
  Materials sent back from the review to be counted again are listed ("To recount"). Once counting
  has finished, those who run the stock take see the review (StockTakeReview) instead.

  Two ways in:
    managers / admins (no sheetId): every area; their figures count at once. Staff counts show in a
      panel to approve or send back (initialSheet: open one, e.g. from a notification).
    a staff count sheet (sheetId; e.g. from the sales point): one area; sent to a manager for
      approval, with messages both ways. onBack: leave it.
*/
const REFRESH_MS = 30000;
const ALL = '__all__'; // the "All areas" tab
const FILTERS = [
  { value: 'area', label: 'In this area' },
  { value: 'todo', label: 'Not counted yet' },
  { value: 'all', label: 'All materials' },
];
const phoneQuery = '(max-width: 767px)';
const subscribePhone = (callback) => {
  const media = window.matchMedia(phoneQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
};
const isPhone = () => window.matchMedia(phoneQuery).matches;
const subscribeOnline = (callback) => {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
};
const noop = () => () => {};

// a server line -> a figure as the boxes show it
const toFigure = (line) => ({
  packs: Object.fromEntries((line.packs || []).map((p) => [p.packId, p.count])),
  packQuantity: Object.fromEntries(
    (line.packs || []).map((p) => [p.packId, p.quantity])
  ),
  loose: line.loose ? line.loose : line.packs?.length ? '' : line.loose,
  countedBy: line.countedBy?.name || '',
  countedAt: line.countedAt,
  fromShift: line.fromShift?.number || '',
});
const figuresFrom = (counts, queued) => {
  const figures = {};
  for (const line of counts) {
    figures[figureKey(line.area, line.material, line.batch)] = toFigure(line);
  }
  // what is still waiting to be sent wins over the server's copy
  for (const [key, e] of Object.entries(queued)) {
    if (e.remove) delete figures[key];
    else {
      figures[key] = {
        packs: Object.fromEntries(
          (e.packs || []).map((p) => [p.packId, p.count])
        ),
        loose: e.loose ?? '',
        countedBy: 'you',
        countedAt: e.countedAt,
        pending: true,
      };
    }
  }
  return figures;
};
const entered = (v) => v !== '' && v !== undefined && v !== null;

const StockTakeCount = ({
  id,
  sheetId = null,
  onBack = null,
  initialSheet = null,
}) => {
  const [askConfirm, confirmModal] = useConfirm();
  const router = useRouter();
  const { to } = useAccountArea();
  const backLink = to(
    '/pages/account/admin/reports/inventory?tab=stock-reconciliation'
  );
  const [sheet, setSheet] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [figures, setFigures] = useState({});
  const [area, setArea] = useState(null);
  const [filter, setFilter] = useState('area');
  const [search, setSearch] = useState('');
  const [targets, setTargets] = useState({}); // material -> batch id | NONE (where scans go)
  const [unlisted, setUnlisted] = useState({}); // material -> show "batch not listed"
  const [extra, setExtra] = useState({}); // material -> older batches loaded
  const [loadingMore, setLoadingMore] = useState(null);
  const [added, setAdded] = useState({}); // `${area}|${material}`: added to an area this session
  const [mode, setMode] = useState('type'); // 'type' | 'add'
  const [scan, setScan] = useState('');
  const [scanStatus, setScanStatus] = useState(null);
  const [camera, setCamera] = useState(false);
  const [listView, setListView] = useState(null); // null: phones one at a time, else the list
  const [currentId, setCurrentId] = useState(null);
  const [focusTarget, setFocusTarget] = useState(null);
  const [problems, setProblems] = useState([]);
  const [action, setAction] = useState(null); // 'finish' | 'cancel'
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [staffSheet, setStaffSheet] = useState(null); // the count sheet, in sheet mode
  const [note, setNote] = useState('');
  const [noteTags, setNoteTags] = useState([]); // people @-tagged in the note
  const [sheetsVersion, setSheetsVersion] = useState(0);
  const scanRef = useRef(null);
  const recentlyEdited = useRef({}); // key -> time: not overwritten by the 30-second refresh

  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true
  );
  const canCamera = useSyncExternalStore(noop, cameraAvailable, () => false);
  const oneAtATime = listView === null ? phone : !listView;

  const queue = useCountQueue(id, {
    sheetId,
    onSaved: (lines) =>
      setFigures((current) => {
        const next = { ...current };
        for (const line of lines) {
          if (line.removed) continue;
          const key = figureKey(line.area, line.material, line.batch);
          if (queued()[key]) continue; // changed again meanwhile
          next[key] = { ...toFigure(line), pending: false };
        }
        return next;
      }),
    onRejected: ({ key, message }) =>
      setProblems((p) => [...p.slice(-4), { key, message }]),
    onClosed: (message) => setNotice(message),
  });

  const { queued } = queue;
  // a fetched sheet -> state (first: the opening load; later: the 30-second refresh)
  const apply = useCallback(
    (response, first = false, own = null) => {
      if (response.error || own?.error) {
        if (first) setLoadError(response.error || own.error);
        return;
      }
      const data = response.data;
      setSheet(data);
      if (own) {
        // a staff count: its own figures; later refreshes only bring its status and messages
        setStaffSheet(own.data);
        if (first) {
          setFigures(
            figuresFrom(own.data.counts, queuedFigures(queueId(id, sheetId)))
          );
          setArea(own.data.area?._id ?? null);
        }
        return;
      }
      setSheetsVersion((v) => v + 1);
      if (first) {
        setFigures(figuresFrom(data.counts, queuedFigures(id)));
        setArea((a) => a ?? data.areas[0]?._id ?? null);
        if (
          data.stockTake.recount?.length &&
          data.stockTake.status === 'counting'
        )
          setFilter('recount');
        return;
      }
      // someone else's figures: take them, except ones being typed here
      setFigures((current) => {
        const fresh = figuresFrom(data.counts, queued());
        const now = Date.now();
        for (const key of Object.keys(current)) {
          if (now - (recentlyEdited.current[key] || 0) < REFRESH_MS) {
            fresh[key] = current[key];
          }
        }
        return fresh;
      });
    },
    [id, sheetId, queued]
  );

  // the count sheet (and, for a staff count, the sheet itself)
  const fetchAll = useCallback(
    () =>
      Promise.all([
        fetchCountSheetService(id),
        sheetId ? fetchSheetService(id, sheetId) : null,
      ]),
    [id, sheetId]
  );
  const load = useCallback(
    () => fetchAll().then(([r, own]) => apply(r, false, own)),
    [fetchAll, apply]
  );

  useEffect(() => {
    let live = true;
    const pull = (first) =>
      fetchAll().then(([r, own]) => live && apply(r, first, own));
    pull(true);
    const every = setInterval(() => pull(false), REFRESH_MS);
    return () => {
      live = false;
      clearInterval(every);
    };
  }, [fetchAll, apply]);

  useEffect(() => {
    if (!focusTarget) return;
    const el = document.getElementById(focusTarget);
    if (el) {
      el.focus();
      el.select?.();
    }
  }, [focusTarget]);

  const take = sheet?.stockTake;
  const counting = sheetId
    ? Boolean(staffSheet?.canEdit)
    : take?.status === 'counting' && take?.canCount;
  // a work station: what is in use (WIP), one figure per material
  const wip = sheet?.areas.find((a) => a._id === area)?.kind === 'station';
  const materials = useMemo(() => sheet?.materials || [], [sheet]);
  const areaName = (a) =>
    a === ALL
      ? 'All areas'
      : sheet?.areas.find((x) => x._id === a)?.name || 'No area';

  // which materials have a figure, and where
  const countedWhere = useMemo(() => {
    const map = {};
    for (const [key, figure] of Object.entries(figures)) {
      const [a, m] = key.split('|');
      const material = materials.find((x) => x._id === m);
      const total = figureTotal(figure, material?.packs || []);
      if (total === null) continue;
      map[m] = map[m] || {};
      map[m][a] = (map[m][a] || 0) + total;
    }
    return map;
  }, [figures, materials]);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return materials.filter((m) => {
      if (term && !m.name.toLowerCase().includes(term)) return false;
      if (area === ALL) return Boolean(countedWhere[m._id]);
      if (filter === 'recount')
        return (sheet?.stockTake.recount || []).some(
          (r) => r.material === m._id
        );
      if (filter === 'all' || !sheet?.areas.length) return true;
      if (filter === 'todo') return !countedWhere[m._id];
      return (
        m.areas.includes(area) ||
        countedWhere[m._id]?.[area || ''] !== undefined ||
        added[`${area}|${m._id}`]
      );
    });
  }, [materials, search, filter, sheet, area, countedWhere, added]);

  const currentIndex = Math.max(
    0,
    list.findIndex((m) => m._id === currentId)
  );
  const current = list[currentIndex];

  const backButton = (children, className) =>
    onBack ? (
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className={className}
      >
        {children}
      </button>
    ) : (
      <Link
        href={backLink}
        aria-label="Back to stock takes"
        className={className}
      >
        {children}
      </Link>
    );

  if (loadError) {
    return (
      <div className="p-4 flex flex-col gap-3">
        {backButton(
          <>
            <FaArrowLeft className="inline" /> Back
          </>,
          'text-sm text-brand-blue self-start'
        )}
        <ErrorInterface error={loadError} />
      </div>
    );
  }
  if (!sheet || (sheetId && !staffSheet)) return <Spinner />;
  // counting finished: those who run it review and post it
  if (
    !sheetId &&
    sheet.stockTake.canRun &&
    ['review', 'posted'].includes(sheet.stockTake.status)
  ) {
    return (
      <StockTakeReview
        key={sheet.stockTake.status}
        id={id}
        backLink={backLink}
        initialSheet={initialSheet}
        onChanged={load}
      />
    );
  }

  const targetOf = (m) =>
    (wip && NONE) ||
    targets[m._id] ||
    m.batches.find((b) => !b.emptied)?._id ||
    m.batches[0]?._id ||
    NONE;

  const change = (key, figure) => {
    const [a, materialId, batch] = key.split('|');
    const material = materials.find((x) => x._id === materialId);
    const countedAt = new Date().toISOString();
    const any =
      entered(figure.loose) || Object.values(figure.packs || {}).some(entered);
    recentlyEdited.current[key] = Date.now();
    setFigures((f) => ({
      ...f,
      [key]: { ...figure, countedBy: 'you', countedAt, pending: true },
    }));
    queue.enqueue(key, {
      area: a || null,
      material: materialId,
      batch: batch === NONE ? null : batch,
      packs: (material?.packs || [])
        .filter((p) => entered(figure.packs?.[p._id]))
        .map((p) => ({ packId: p._id, count: Number(figure.packs[p._id]) })),
      loose: entered(figure.loose) ? Number(figure.loose) : 0,
      countedAt,
      ...(any ? {} : { remove: true }),
    });
  };

  const backToScan = () => {
    setFocusTarget(null);
    setTimeout(() => scanRef.current?.focus(), 0);
  };

  const handleCode = async (raw) => {
    const code = String(raw || '').trim();
    if (!code) return;
    if (area === ALL) {
      setScanStatus({ error: true, text: 'Choose an area to count in first.' });
      return;
    }
    let material = materials.find((m) => m.barcode === code);
    let pack = null;
    if (!material) {
      material = materials.find((m) => m.packs.some((p) => p.barcode === code));
      pack = material?.packs.find((p) => p.barcode === code) || null;
    }
    if (!material) {
      const found = await lookupMaterialBarcodeService(code, take.branch._id);
      setScanStatus({
        error: true,
        text: found.data
          ? `${found.data.material.name} is not in this stock take.`
          : `Nothing has the barcode ${code}.`,
      });
      return;
    }
    // make sure it shows here
    if (area) setAdded((a) => ({ ...a, [`${area}|${material._id}`]: true }));
    if (filter === 'todo' && countedWhere[material._id]) setFilter('area');
    setSearch('');
    setCurrentId(material._id);
    const batch = targetOf(material);
    const key = figureKey(area, material._id, batch === NONE ? null : batch);
    const batchName =
      batch === NONE
        ? wip
          ? 'in use'
          : 'batch not listed'
        : [...material.batches, ...(extra[material._id] || [])].find(
            (b) => b._id === batch
          )?.number;
    if (batch === NONE && !wip) {
      setUnlisted((u) => ({ ...u, [material._id]: true }));
    }
    if (mode === 'add') {
      const figure = figures[key] || {};
      const next = pack
        ? {
            ...figure,
            packs: {
              ...(figure.packs || {}),
              [pack._id]: (Number(figure.packs?.[pack._id]) || 0) + 1,
            },
          }
        : { ...figure, loose: (Number(figure.loose) || 0) + 1 };
      change(key, next);
      setScanStatus({
        error: false,
        text: `+1 ${pack ? pack.name : material.unit} · ${material.name} (${batchName}): ${fmt(figureTotal(next, material.packs))} ${material.unit}`,
      });
    } else {
      setCamera(false);
      setFocusTarget(
        `${inputId(material._id, batch === NONE ? null : batch, pack ? pack._id : 'loose')}`
      );
      setScanStatus({
        error: false,
        text: `${material.name} (${batchName}): type the number of ${pack ? pack.name : material.unit}, then Enter.`,
      });
    }
  };

  const moreBatches = async (m) => {
    setLoadingMore(m._id);
    const response = await fetchMaterialBatchesService(id, m._id);
    setLoadingMore(null);
    if (response.data) setExtra((e) => ({ ...e, [m._id]: response.data }));
  };

  const elsewhereText = (m) => {
    const where = Object.entries(countedWhere[m._id] || {}).filter(
      ([a]) => a !== (area || '')
    );
    return where.length
      ? where.map(([a, q]) => `${areaName(a)} ${fmt(q)}`).join(', ')
      : '';
  };

  // clear every figure of a material in this area: back to not counted here
  const clearCard = async (m) => {
    if (
      !(await askConfirm(
        `Clear ${m.name}${sheet.areas.length ? ` in ${areaName(area)}` : ''}? It goes back to not counted.`
      ))
    )
      return;
    const prefix = `${area || ''}|${m._id}|`;
    const keys = Object.keys(figures).filter((k) => k.startsWith(prefix));
    const countedAt = new Date().toISOString();
    setFigures((f) => {
      const next = { ...f };
      for (const key of keys) delete next[key];
      return next;
    });
    for (const key of keys) {
      const batch = key.split('|')[2];
      recentlyEdited.current[key] = Date.parse(countedAt);
      queue.enqueue(key, {
        area: area || null,
        material: m._id,
        batch: batch === NONE ? null : batch,
        packs: [],
        loose: 0,
        countedAt,
        remove: true,
      });
    }
    setAdded((a) => ({ ...a, [`${area}|${m._id}`]: false }));
    setUnlisted((u) => ({ ...u, [m._id]: false }));
  };

  const card = (m) => (
    <CountCard
      key={`${area}-${m._id}`}
      material={m}
      area={area}
      figures={figures}
      target={targetOf(m)}
      onTarget={(b) => setTargets((t) => ({ ...t, [m._id]: b }))}
      onChange={change}
      showUnlisted={Boolean(unlisted[m._id])}
      onShowUnlisted={() => setUnlisted((u) => ({ ...u, [m._id]: true }))}
      extraBatches={extra[m._id]}
      onMoreBatches={() => moreBatches(m)}
      loadingMore={loadingMore === m._id}
      elsewhere={elsewhereText(m)}
      readOnly={!counting}
      big={oneAtATime}
      onEnter={mode === 'type' ? backToScan : undefined}
      wip={wip}
      onClear={() => clearCard(m)}
    />
  );

  const countedCount = Object.keys(countedWhere).length;
  const total = take.totalMaterials || materials.length;
  const percent = total ? Math.round((countedCount / total) * 100) : 0;

  const run = async (call, after) => {
    setBusy(true);
    setNotice(null);
    const response = await call();
    setBusy(false);
    if (response.error) {
      setNotice(response.error);
      return;
    }
    setAction(null);
    after?.(response);
    load();
    return true;
  };

  // areas: nothing counted in this one (by anyone counting directly; staff counts are checked by
  // the server) -> it can be taken off the stock take
  const areaCounted = (a) =>
    Object.values(countedWhere).some((where) => where[a] !== undefined);
  const removeArea = async (a) => {
    if (
      !(await askConfirm(
        `Take ${areaName(a)} off this stock take? Nothing is counted there. You can put it back.`
      ))
    )
      return;
    const next = sheet.areas.find((x) => x._id !== a)?._id ?? null;
    if (await run(() => removeStockTakeAreaService(id, a))) setArea(next);
  };
  const removeEmptySheet = async () => {
    if (!(await askConfirm(`Remove your count of ${staffSheet.area?.name}?`)))
      return;
    if (await run(() => removeSheetService(id, sheetId))) {
      if (onBack) onBack();
      else router.push(backLink);
    }
  };
  const readOwn = () =>
    readSheetService(id, sheetId).then((r) => {
      if (!r.error) setStaffSheet((s) => (s ? { ...s, unread: 0 } : s));
    });

  return (
    <div className="min-h-full bg-background-1 flex flex-col">
      {confirmModal}
      {/* header (inside the sales point, onBack: below its search bar and menus) */}
      <div
        className={`sticky top-0 ${onBack ? 'z-[5]' : 'z-40'} bg-white shadow-sm px-3 md:px-5 py-2 flex flex-col gap-2`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            {backButton(<FaArrowLeft />, 'p-2 text-brand-blue')}
            <div className="min-w-0">
              <h1 className="font-semibold text-text-black truncate">
                {staffSheet
                  ? `Counting ${staffSheet.area?.name}${wip ? ' (in use)' : ''}`
                  : `${take.number} · ${take.branch.name}`}
              </h1>
              <p className="text-[11px] text-text-gray">
                {take.kind === 'spot' ? 'Spot check' : 'Full count'}
                {take.blind ? ' · blind' : ''} · {countedCount} of {total}{' '}
                counted
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`flex items-center gap-1 ${!online || queue.offline ? 'text-amber-700' : queue.pending ? 'text-brand-blue' : 'text-green-700'}`}
              role="status"
            >
              {!online || queue.offline ? (
                <>
                  <FaWifi /> Offline · {queue.pending} waiting
                </>
              ) : queue.pending ? (
                <>
                  <FaCloudUploadAlt /> Saving {queue.pending}…
                </>
              ) : (
                'All saved'
              )}
            </span>
            {staffSheet && <StatusChip status={staffSheet.status} />}
            {counting && (
              <button
                type="button"
                onClick={() => setAction(staffSheet ? 'submit' : 'finish')}
                className="h-9 px-3 rounded-md bg-brand-green text-white text-sm"
              >
                {staffSheet ? 'Send for approval' : 'Finish counting'}
              </button>
            )}
          </div>
        </div>
        <div
          className="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Counted"
        >
          <div
            className="h-full bg-brand-green transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>

        {counting && area !== ALL && (
          <div className="flex flex-wrap items-center gap-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleCode(scan);
                setScan('');
              }}
              className="flex-1 min-w-[12rem] relative"
            >
              <FaBarcode className="absolute left-3 top-1/2 -translate-y-1/2 text-text-gray" />
              <input
                ref={scanRef}
                value={scan}
                onChange={(e) => setScan(e.target.value.replace(/\s+/g, ''))}
                placeholder="Scan a barcode here"
                aria-label="Scan a barcode"
                autoComplete="off"
                spellCheck={false}
                className="w-full h-10 rounded-md border border-gray-border pl-9 pr-2 text-sm"
              />
            </form>
            {canCamera && (
              <button
                type="button"
                onClick={() => setCamera(true)}
                className="h-10 px-3 rounded-md border border-brand-blue text-brand-blue text-sm flex items-center gap-1"
              >
                <FaCamera /> Camera
              </button>
            )}
            <div
              className="flex rounded-md border border-gray-border overflow-hidden text-xs"
              role="group"
              aria-label="Scan mode"
            >
              {[
                ['type', 'Scan, then type'],
                ['add', 'Scan to add 1'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setMode(value)}
                  aria-pressed={mode === value}
                  className={`h-10 px-2 ${mode === value ? 'bg-brand-blue text-white' : 'bg-white text-text-black'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
        {scanStatus && (
          <p
            role="status"
            className={`text-xs ${scanStatus.error ? 'text-error' : 'text-green-700'}`}
          >
            {scanStatus.text}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 p-2 md:p-4">
        {staffSheet && staffSheet.status === 'sent_back' && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-900">
            <p className="font-semibold">Sent back to you</p>
            <p>
              {[...staffSheet.trail]
                .reverse()
                .find((t) => t.action === 'sent back')?.note ||
                'A manager asked for changes.'}
            </p>
            <p className="text-xs mt-1">
              Change the figures below, then send it for approval again.
            </p>
          </div>
        )}
        {staffSheet && staffSheet.status === 'submitted' && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
            Sent for approval. A manager will approve it or send it back; you
            will see it here.
          </div>
        )}
        {staffSheet && staffSheet.status === 'approved' && (
          <div className="rounded-xl bg-green-50 border border-green-200 p-3 text-sm text-green-900">
            Approved
            {staffSheet.reviewedBy ? ` by ${staffSheet.reviewedBy.name}` : ''}.
            It counts in the stock take.
          </div>
        )}
        {staffSheet && (
          <SheetTrail
            trail={staffSheet.trail}
            busy={busy}
            unread={staffSheet.unread}
            onRead={readOwn}
            people={staffSheet.people || []}
            onSend={(text, mentions) =>
              run(() => sheetMessageService(id, sheetId, text, mentions))
            }
          />
        )}
        {staffSheet?.canEdit && countedCount === 0 && queue.pending === 0 && (
          <p className="text-xs text-text-gray flex flex-wrap items-center gap-2">
            Nothing to count here?
            <button
              type="button"
              disabled={busy}
              onClick={removeEmptySheet}
              className="text-red-700 hover:underline flex items-center gap-1"
            >
              <FaTrashAlt /> Remove this count
            </button>
          </p>
        )}
        {!staffSheet && take.canRun && (
          <StaffCounts
            id={id}
            materials={materials}
            version={sheetsVersion}
            initialSheet={initialSheet}
          />
        )}
        {!staffSheet && take.canRun && take.status === 'counting' && (
          <FromShiftClosing id={id} onUsed={load} />
        )}
        {!staffSheet && take.status !== 'counting' && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 flex flex-col gap-2">
            <p>
              {take.status === 'review'
                ? `Counting finished${take.countingDoneBy ? ` by ${take.countingDoneBy.name}` : ''}. A manager reviews it against the system and posts it.`
                : take.status === 'cancelled'
                  ? `Cancelled${take.cancelledBy ? ` by ${take.cancelledBy.name}` : ''}: ${take.cancelReason}`
                  : 'Posted.'}
            </p>
            {take.canRun && take.status === 'review' && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => reopenCountingService(id))}
                  className="h-9 px-3 rounded-md border border-brand-blue text-brand-blue bg-white"
                >
                  Reopen for counting
                </button>
                <button
                  type="button"
                  onClick={() => setAction('cancel')}
                  className="h-9 px-3 rounded-md border border-red-300 text-red-700 bg-white"
                >
                  Cancel stock take
                </button>
              </div>
            )}
          </div>
        )}
        {notice && (
          <p role="alert" className="text-sm text-error">
            {notice}
          </p>
        )}
        {problems.length > 0 && (
          <div className="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-800">
            <p className="font-semibold">Some figures could not be saved:</p>
            <ul className="list-disc pl-4">
              {problems.map((p, i) => (
                <li key={i}>{p.message}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => setProblems([])}
              className="underline mt-1"
            >
              Dismiss
            </button>
          </div>
        )}

        {!staffSheet &&
          take.status === 'counting' &&
          take.recount?.length > 0 && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-sm text-blue-900">
              <p className="font-semibold">
                Sent back from the review to recount
              </p>
              <p className="capitalize">
                {take.recount
                  .map(
                    (r) =>
                      materials.find((m) => m._id === r.material)?.name || ''
                  )
                  .filter(Boolean)
                  .join(', ')}
              </p>
              <p className="text-xs mt-1">
                Count them again (choose &quot;To recount&quot;), then finish
                counting to review it again.
              </p>
            </div>
          )}

        {/* areas, filters */}
        {!staffSheet && sheet.areas.length > 0 && (
          <nav
            aria-label="Storage areas"
            className="flex gap-2 overflow-x-auto no-scrollbar"
          >
            {sheet.areas.map((a, i) => (
              <button
                key={a._id}
                type="button"
                onClick={() => {
                  setArea(a._id);
                  setCurrentId(null);
                }}
                aria-current={area === a._id ? 'true' : undefined}
                className={`shrink-0 h-9 px-3 rounded-full border text-sm ${area === a._id ? 'border-brand-blue bg-brand-blue text-white' : 'border-gray-border bg-white'}`}
              >
                {i + 1}. {a.name}
                {a.kind === 'station' ? ' (WIP)' : ''}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setArea(ALL);
                setCurrentId(null);
              }}
              aria-current={area === ALL ? 'true' : undefined}
              className={`shrink-0 h-9 px-3 rounded-full border text-sm flex items-center gap-1 ${area === ALL ? 'border-amber-500 bg-amber-400 text-text-black font-semibold' : 'border-amber-300 bg-amber-50 text-amber-900'}`}
            >
              <FaLayerGroup /> All areas
            </button>
          </nav>
        )}
        {!staffSheet &&
          take.canRun &&
          counting &&
          area &&
          area !== ALL &&
          !areaCounted(area) && (
            <p className="text-xs text-text-gray flex flex-wrap items-center gap-2">
              Nothing counted in {areaName(area)}.
              <button
                type="button"
                disabled={busy}
                onClick={() => removeArea(area)}
                className="text-red-700 hover:underline flex items-center gap-1"
              >
                <FaTrashAlt /> Take it off this stock take
              </button>
            </p>
          )}
        {!staffSheet && sheet.removedAreas?.length > 0 && (
          <p className="text-xs text-text-gray flex flex-wrap items-center gap-x-3 gap-y-1">
            Taken off:
            {sheet.removedAreas.map((a) => (
              <span key={a._id} className="flex items-center gap-1">
                {a.name}
                {take.canRun && counting && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(() => restoreStockTakeAreaService(id, a._id))
                    }
                    className="text-brand-blue hover:underline"
                  >
                    (put back)
                  </button>
                )}
              </span>
            ))}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {(sheet.areas.length > 0 || take.recount?.length > 0) &&
            area !== ALL && (
              <select
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setCurrentId(null);
                }}
                aria-label="Show"
                className="h-9 rounded-md border border-gray-border px-2 text-sm bg-white"
              >
                {[
                  ...(take.recount?.length && !staffSheet
                    ? [
                        {
                          value: 'recount',
                          label: `To recount (${take.recount.length})`,
                        },
                      ]
                    : []),
                  ...(sheet.areas.length ? FILTERS : [FILTERS[2]]),
                ].map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            )}
          <span className="relative flex-1 min-w-[10rem]">
            <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-text-gray text-xs" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentId(null);
              }}
              placeholder="Find a material"
              aria-label="Find a material"
              className="w-full h-9 rounded-md border border-gray-border pl-8 pr-2 text-sm bg-white"
            />
          </span>
          <button
            type="button"
            onClick={() => setListView(oneAtATime)}
            className={`h-9 px-3 rounded-md border border-gray-border bg-white text-sm items-center gap-1 ${area === ALL ? 'hidden' : 'flex'}`}
          >
            {oneAtATime ? (
              <>
                <FaList /> List
              </>
            ) : (
              <>
                <FaRegSquare /> One at a time
              </>
            )}
          </button>
        </div>

        {/* the materials */}
        {area === ALL ? (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-text-gray">
              Each material added up across the areas it was counted in
              (highlighted when counted in more than one). Tap an area to count
              there. Approved staff counts are added in the review.
            </p>
            {list.length === 0 ? (
              <div className="bg-white rounded-xl p-6 text-sm text-text-gray text-center">
                Nothing counted yet.
              </div>
            ) : (
              <ul className="bg-white rounded-xl border border-gray-border divide-y divide-gray-border">
                {list.map((m) => {
                  const where = Object.entries(countedWhere[m._id] || {});
                  const sum = where.reduce((s, [, q]) => s + q, 0);
                  const several = where.length > 1;
                  return (
                    <li
                      key={m._id}
                      className={`p-3 flex flex-col gap-1.5 text-text-black ${several ? 'bg-amber-50' : ''}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold uppercase">
                          {m.name}
                          {several && (
                            <span className="block text-[11px] font-normal normal-case text-amber-800">
                              Counted in {where.length} areas, added up
                            </span>
                          )}
                        </span>
                        <span className="font-semibold whitespace-nowrap">
                          {fmt(sum)} {m.unit}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {where.map(([a, q]) => (
                          <button
                            key={a}
                            type="button"
                            onClick={() => {
                              setArea(a || null);
                              setFilter('area');
                              setSearch('');
                              setCurrentId(m._id);
                            }}
                            className="rounded-full border border-gray-border bg-white px-2 py-0.5 text-xs hover:border-brand-blue"
                          >
                            {areaName(a)}
                            {sheet.areas.find((x) => x._id === a)?.kind ===
                            'station'
                              ? ' (WIP)'
                              : ''}
                            : <b>{fmt(q)}</b>
                          </button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : list.length === 0 ? (
          <div className="bg-white rounded-xl p-6 text-sm text-text-gray text-center">
            {filter === 'area' && sheet.areas.length
              ? `Nothing is kept in ${areaName(area)} yet. Scan an item, or choose "Not counted yet" or "All materials" to add one here.`
              : filter === 'todo'
                ? 'Everything has been counted.'
                : 'No materials match.'}
          </div>
        ) : oneAtATime ? (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-text-gray text-center">
              {currentIndex + 1} of {list.length}
              {sheet.areas.length ? ` in ${areaName(area)}` : ''}
            </p>
            {current && card(current)}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentId(list[currentIndex - 1]._id)}
                className="flex-1 h-12 rounded-md border border-gray-border bg-white flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <FaChevronLeft /> Previous
              </button>
              <button
                type="button"
                disabled={currentIndex >= list.length - 1}
                onClick={() => setCurrentId(list[currentIndex + 1]._id)}
                className="flex-1 h-12 rounded-md bg-brand-blue text-white flex items-center justify-center gap-2 disabled:opacity-40"
              >
                Next <FaChevronRight />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {list.map(card)}
          </div>
        )}
      </div>

      {camera && (
        <CameraScanner
          continuous={mode === 'add'}
          title={mode === 'add' ? 'Scan to add 1' : 'Scan an item'}
          status={scanStatus}
          onDetected={handleCode}
          onClose={() => setCamera(false)}
        />
      )}

      {action && (
        <div
          className="fixed inset-0 z-[80] bg-black/60 flex items-center justify-center p-4"
          onClick={() => setAction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl w-full max-w-md p-4 flex flex-col gap-3 text-text-black"
          >
            {action === 'submit' ? (
              <>
                <h2 className="font-semibold">Send for approval?</h2>
                <p className="text-sm">
                  {countedCount} material{countedCount === 1 ? '' : 's'} counted
                  in {staffSheet.area?.name}. A manager approves it or sends it
                  back to you.
                </p>
                <MentionField
                  listBelow
                  value={note}
                  onChange={(text, mentions) => {
                    setNote(text);
                    setNoteTags(mentions);
                  }}
                  people={staffSheet.people || []}
                  placeholder="Note for the manager (optional) · @ to tag"
                  ariaLabel="Note for the manager"
                  className="w-full h-10 rounded-md border border-gray-border px-2 text-sm"
                />
                {queue.pending > 0 && (
                  <p className="text-sm text-amber-800">
                    Wait for &quot;All saved&quot; first
                    {!online ? ' (this device is offline)' : ''}.
                  </p>
                )}
              </>
            ) : action === 'finish' ? (
              <>
                <h2 className="font-semibold">Finish counting?</h2>
                <p className="text-sm">
                  {countedCount} of {total} materials counted.
                  {total - countedCount > 0
                    ? ` ${total - countedCount} not counted will be treated as not checked.`
                    : ''}{' '}
                  No more figures can be entered unless it is reopened.
                </p>
                {queue.pending > 0 && (
                  <p className="text-sm text-amber-800">
                    {queue.pending} figure
                    {queue.pending === 1 ? ' is' : 's are'} still waiting to be
                    saved
                    {!online ? ' (this device is offline)' : ''}. Wait for
                    &quot;All saved&quot; first.
                  </p>
                )}
                {take.sheets?.submitted > 0 && (
                  <p className="text-sm text-amber-800">
                    {take.sheets.submitted} staff count
                    {take.sheets.submitted === 1 ? ' is' : 's are'} still
                    waiting for approval. You can approve them after finishing.
                  </p>
                )}
              </>
            ) : (
              <>
                <h2 className="font-semibold">Cancel this stock take?</h2>
                <p className="text-sm">
                  The figures are kept but nothing is posted.
                </p>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  rows={2}
                  placeholder="Why? (e.g. started on the wrong branch)"
                  className="rounded-md border border-gray-border p-2 text-sm"
                />
              </>
            )}
            {notice && <p className="text-sm text-error">{notice}</p>}
            <div className="flex justify-between gap-2">
              {action === 'finish' && take.canRun ? (
                <button
                  type="button"
                  onClick={() => {
                    setNotice(null);
                    setAction('cancel');
                  }}
                  className="text-sm text-red-700 hover:underline"
                >
                  Cancel the stock take instead
                </button>
              ) : (
                <span />
              )}
              <span className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAction(null)}
                  className="h-9 px-3 text-sm text-text-gray hover:underline"
                >
                  Back
                </button>
                {action === 'submit' ? (
                  <button
                    type="button"
                    disabled={busy || queue.pending > 0}
                    onClick={async () => {
                      if (
                        await run(() =>
                          submitSheetService(
                            id,
                            sheetId,
                            note.trim() || undefined,
                            noteTags
                          )
                        )
                      )
                        setNote('');
                    }}
                    className="h-9 px-4 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
                  >
                    {busy ? 'Sending…' : 'Send for approval'}
                  </button>
                ) : action === 'finish' ? (
                  <button
                    type="button"
                    disabled={busy || queue.pending > 0}
                    onClick={() =>
                      run(
                        () => finishCountingService(id),
                        () => router.push(backLink)
                      )
                    }
                    className="h-9 px-4 rounded-md bg-brand-green text-white text-sm disabled:opacity-50"
                  >
                    {busy ? 'Finishing…' : 'Finish counting'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || !reason.trim()}
                    onClick={() =>
                      run(
                        () => cancelStockTakeService(id, reason.trim()),
                        () => router.push(backLink)
                      )
                    }
                    className="h-9 px-4 rounded-md bg-error text-white text-sm disabled:opacity-50"
                  >
                    {busy ? 'Cancelling…' : 'Cancel stock take'}
                  </button>
                )}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StockTakeCount;
