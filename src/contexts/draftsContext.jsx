'use client';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useAuth } from '@/contexts/authContext';

/*
  Half-filled forms (a purchase record, a stock transfer...) kept while the user moves around the
  app, and saved on the device so they survive a reload or closing the tab. Like the product
  creation draft (createProductsContext), but for any form, and per user: someone else logging in
  on the same device doesn't get them.

    const [record, setRecord, clearRecord, ready] = useDraft('purchase.record', emptyForm);

  setRecord takes a value or an updater, like useState. Clear the draft once the form is
  submitted. `ready` is false until the saved drafts are read (the first render after a reload),
  so a form can wait instead of flashing empty.

  Mounted in the admin and manager layouts.
*/
const DraftsContext = createContext(null);
const keyFor = (userId) => `smartco-drafts:${userId}`;

const readSaved = (userId) => {
  try {
    return JSON.parse(localStorage.getItem(keyFor(userId)) || '{}') || {};
  } catch (error) {
    console.error('Could not read saved drafts', error);
    return {};
  }
};

export const DraftsProvider = ({ children }) => {
  const { user } = useAuth() || {};
  const userId = user?._id || null;
  // the drafts of store.userId; the user is only known after the page is in the browser
  const [store, setStore] = useState({ userId: null, drafts: {} });

  // read this user's drafts (again when a different user logs in)
  if (userId && store.userId !== userId) {
    setStore({ userId, drafts: readSaved(userId) });
  }
  const ready = !!userId && store.userId === userId;

  // save on every change
  useEffect(() => {
    if (!store.userId) return;
    try {
      if (Object.keys(store.drafts).length === 0) {
        localStorage.removeItem(keyFor(store.userId));
      } else {
        localStorage.setItem(
          keyFor(store.userId),
          JSON.stringify(store.drafts)
        );
      }
    } catch (error) {
      console.error('Could not save drafts', error);
    }
  }, [store]);

  const setDrafts = useCallback(
    (update) => setStore((prev) => ({ ...prev, drafts: update(prev.drafts) })),
    []
  );

  const value = { drafts: ready ? store.drafts : {}, setDrafts, ready };
  return (
    <DraftsContext.Provider value={value}>{children}</DraftsContext.Provider>
  );
};

export const useDraft = (name, initial) => {
  const ctx = useContext(DraftsContext);
  const initialRef = useRef(initial);
  // outside a provider it is plain state, so a form still works
  const [local, setLocal] = useState(initial);

  const setDrafts = ctx?.setDrafts;
  const set = useCallback(
    (next) => {
      if (!setDrafts) return setLocal(next);
      setDrafts((prev) => {
        const current = name in prev ? prev[name] : initialRef.current;
        const value = typeof next === 'function' ? next(current) : next;
        return { ...prev, [name]: value };
      });
    },
    [setDrafts, name]
  );

  const clear = useCallback(() => {
    if (!setDrafts) return setLocal(initialRef.current);
    setDrafts((prev) => {
      if (!(name in prev)) return prev;
      const rest = { ...prev };
      delete rest[name];
      return rest;
    });
  }, [setDrafts, name]);

  if (!ctx) return [local, set, clear, true];
  const value = name in ctx.drafts ? ctx.drafts[name] : initial;
  return [value, set, clear, ctx.ready];
};
