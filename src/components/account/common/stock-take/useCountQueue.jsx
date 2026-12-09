'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  saveCountsService,
  saveSheetCountsService,
} from '@/services/stockTakeServices';

/*
  Counted figures waiting to reach the server. Every change goes here first and is kept on the
  device (localStorage), so a dropped connection, a refresh or a dead battery loses nothing; it is
  sent a moment later, and again whenever the connection comes back. A figure changed again while
  it was being sent stays queued and goes next.
    enqueue(key, entry): entry = { area, material, batch, packs, loose, countedAt, remove? }
    onSaved(lines): what the server saved; onRejected({ key, message }): could not be saved
  sheetId: figures on a staff count sheet (kept apart from the stock take's own)
*/
const BATCH = 200;
const storageKey = (id) => `smartco:stocktake:${id}:queue`; // id: the stock take, or take:sheet
const read = (id) => {
  try {
    return JSON.parse(localStorage.getItem(storageKey(id)) || '{}') || {};
  } catch {
    return {};
  }
};
const write = (id, queue) => {
  try {
    if (Object.keys(queue).length) {
      localStorage.setItem(storageKey(id), JSON.stringify(queue));
    } else {
      localStorage.removeItem(storageKey(id));
    }
  } catch {
    // private mode / storage full: the figures are still sent from memory
  }
};

export const queueId = (stockTakeId, sheetId) =>
  sheetId ? `${stockTakeId}:${sheetId}` : stockTakeId;
export const queuedFigures = (id) => read(id);

const useCountQueue = (
  stockTakeId,
  { onSaved, onRejected, onClosed, sheetId = null }
) => {
  const storeId = queueId(stockTakeId, sheetId);
  const [initial] = useState(() => read(storeId));
  const queue = useRef(initial);
  const sending = useRef(false);
  const timer = useRef(null);
  const again = useRef(() => {}); // flush, for the retries it schedules itself
  const handlers = useRef({ onSaved, onRejected, onClosed });
  useEffect(() => {
    handlers.current = { onSaved, onRejected, onClosed };
  });
  const [state, setState] = useState(() => ({
    pending: Object.keys(initial).length,
    saving: false,
    offline: false,
    closed: null,
  }));
  const refresh = (patch = {}) =>
    setState((s) => ({
      ...s,
      pending: Object.keys(queue.current).length,
      ...patch,
    }));

  const flush = useCallback(async () => {
    if (sending.current) return;
    const entries = Object.entries(queue.current).slice(0, BATCH);
    if (!entries.length) return;
    sending.current = true;
    refresh({ saving: true });
    const payload = entries.map(([, e]) => ({
      area: e.area,
      material: e.material,
      batch: e.batch,
      packs: e.packs,
      loose: e.loose,
      countedAt: e.countedAt,
      ...(e.remove ? { remove: true } : {}),
    }));
    const response = sheetId
      ? await saveSheetCountsService(stockTakeId, sheetId, payload)
      : await saveCountsService(stockTakeId, payload);
    sending.current = false;
    if (response.offline) {
      refresh({ saving: false, offline: true });
      clearTimeout(timer.current);
      timer.current = setTimeout(() => again.current(), 10000);
      return;
    }
    if (response.error) {
      // e.g. counting was finished or the stock take cancelled: stop sending, keep the figures
      refresh({ saving: false, offline: false, closed: response.error });
      handlers.current.onClosed?.(response.error);
      return;
    }
    const rejected = new Map(
      (response.data?.rejected || []).map((r) => [r.index, r])
    );
    entries.forEach(([key, sent], index) => {
      const problem = rejected.get(index);
      if (problem?.retry) return;
      // changed again while it was on its way: keep the newer one
      if (queue.current[key]?.v !== sent.v) return;
      delete queue.current[key];
      if (problem)
        handlers.current.onRejected?.({ key, message: problem.message });
    });
    write(storeId, queue.current);
    handlers.current.onSaved?.(response.data?.saved || []);
    refresh({ saving: false, offline: false });
    if (Object.keys(queue.current).length) {
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => again.current(),
        rejected.size ? 3000 : 300
      );
    }
  }, [stockTakeId, sheetId, storeId]);
  useEffect(() => {
    again.current = flush;
  }, [flush]);

  const enqueue = useCallback(
    (key, entry) => {
      queue.current = {
        ...queue.current,
        [key]: { ...entry, v: `${Date.now()}-${Math.random()}` },
      };
      write(storeId, queue.current);
      refresh();
      clearTimeout(timer.current);
      timer.current = setTimeout(() => again.current(), 700);
    },
    [storeId]
  );

  useEffect(() => {
    const again = () => flush();
    window.addEventListener('online', again);
    const every = setInterval(again, 15000);
    const first = setTimeout(again, 500);
    return () => {
      window.removeEventListener('online', again);
      clearInterval(every);
      clearTimeout(first);
      clearTimeout(timer.current);
    };
  }, [flush]);

  // what is still waiting (stable, for use in effects)
  const queued = useCallback(() => queue.current, []);

  return { ...state, enqueue, flush, queued };
};

export default useCountQueue;
