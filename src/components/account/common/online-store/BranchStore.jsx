'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FaArrowDown,
  FaArrowLeft,
  FaArrowUp,
  FaEyeSlash,
  FaPen,
  FaTrashAlt,
} from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import { usePlan } from '@/utilities/planFeatures';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import {
  createStoreGroupService,
  deleteStoreGroupService,
  fetchBranchStoreService,
  orderStoreGroupsService,
  setBranchProductsService,
  setBranchLinkService,
  setBranchStoreEnabledService,
  setBranchKioskService,
  setGroupHiddenService,
  updateStoreGroupService,
} from '@/services/onlineStoreServices';
import { MISSING, StatusBadge, Switch } from './storeStatus';
import StoreSection, { storedOpen, writeOpen } from './StoreSection';
import StoreTabs, { currentTab, useStoredTab } from './StoreTabs';
import StoreSettings from './StoreSettings';
import { BranchPayout } from './Payouts';
import StoreLocation from './StoreLocation';
import {
  CopyLink,
  LinkPartEditor,
  StoreQr,
  linkFor,
  linkPrefix,
} from './storeLink';

/*
  One branch's online store: its store switch (and, on Premium, its own switch for ordering on the
  branch's self-service kiosks, which work with the online store off), the products sold at the
  branch (listed online or
  not, and how long each takes to prepare), arranged in the store groups the whole company shares.
    everyone (admins, the branch's managers): list / unlist, one product, a selection or a whole
      group at once; this branch's own preparation time for made-to-order products; hide a group
      at this branch
  Made to order and its usual time are set on the product (product form), for the till too.
    admins: the groups themselves (add, rename, order, delete, which products are in them)
  Products in no group are shown under "Other", as in the customer app.
*/
const STOCK = {
  in: null,
  low: { label: 'Low stock', className: 'bg-amber-100 text-amber-800' },
  out: { label: 'Out of stock', className: 'bg-red-100 text-red-700' },
  gone: { label: 'Discontinued', className: 'bg-gray-100 text-text-gray' },
};
const OTHER = 'other';
const btn =
  'rounded-lg border border-gray-border px-2 py-1 text-xs hover:bg-background-1 disabled:opacity-50';
const iconBtn =
  'rounded p-1 text-text-gray hover:bg-background-1 hover:text-black disabled:opacity-30';

// this branch's own preparation time for made-to-order products (a whole number of minutes)
const PrepSetter = ({ label, max, disabled, onSet }) => {
  const [text, setText] = useState('');
  const n = Number(text);
  const valid = text.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= max;
  return (
    <span className="inline-flex items-center gap-1">
      <input
        type="number"
        min={1}
        max={max}
        step={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="min"
        aria-label={label}
        className="w-16 rounded border border-gray-border px-1.5 py-0.5 text-xs"
      />
      <button
        type="button"
        disabled={!valid || disabled}
        onClick={() => {
          onSet(n);
          setText('');
        }}
        className={btn}
      >
        {label}
      </button>
    </span>
  );
};

/*
  One product's preparation time here. Not made to order: "Ready" (turned on in the product).
  Made to order: the product's time, or this branch's own (typed in; cleared: back to the product's).
*/
const PrepCell = ({ product: p, max, disabled, onSave }) => {
  const own = p.branchPrepMinutes;
  const [text, setText] = useState(own ? String(own) : '');
  if (!p.madeToOrder) {
    return (
      <span
        className="text-xs text-text-gray"
        title="Not made to order. Turn it on in the product to give it a preparation time."
      >
        Ready
      </span>
    );
  }
  const save = () => {
    const t = text.trim();
    if (t === '') {
      if (own) onSave(null);
      return;
    }
    const n = Number(t);
    if (!Number.isInteger(n) || n < 1 || n > max) {
      setText(own ? String(own) : '');
      return;
    }
    if (n === p.productPrepMinutes) {
      setText('');
      if (own) onSave(null);
      return;
    }
    if (n !== own) onSave(n);
  };
  return (
    <span className="inline-flex items-center gap-1">
      <input
        type="number"
        min={1}
        max={max}
        step={1}
        value={text}
        disabled={disabled}
        placeholder={String(p.productPrepMinutes)}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        aria-label={`${p.name}: preparation time at this branch, in minutes`}
        className="w-16 rounded border border-gray-border px-1.5 py-0.5 text-xs"
      />
      <span className="text-xs text-text-gray whitespace-nowrap">
        min{' '}
        {own ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSave(null)}
            className="text-brand-blue hover:underline"
            title={`Use the product's time (${p.productPrepMinutes} min)`}
          >
            this branch · reset
          </button>
        ) : (
          'product time'
        )}
      </span>
    </span>
  );
};

const BranchStore = ({ branchId, onBack }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [search, setSearch] = useState('');
  const [listedFilter, setListedFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [selected, setSelected] = useState(() => new Set());
  const [newGroup, setNewGroup] = useState('');
  const [renaming, setRenaming] = useState(null); // { id, name }
  const [openNow, setOpenNow] = useState(() => new Map()); // group sections folded this visit
  const [tab, pickTab] = useStoredTab('onlineStore.branchTab', 'products');
  const [confirm, confirmModal] = useConfirm();
  const plan = usePlan(); // the kiosk switch: Premium only

  const reload = useCallback(async () => {
    const response = await fetchBranchStoreService(branchId);
    if (response.error) setError(response.error);
    else setData(response.data);
  }, [branchId]);

  useEffect(() => {
    let alive = true;
    fetchBranchStoreService(branchId).then((response) => {
      if (!alive) return;
      if (response.error) setError(response.error);
      else setData(response.data);
    });
    return () => {
      alive = false;
    };
  }, [branchId]);

  // run a change; branch-store answers replace the page, group answers reload it
  const run = async (fn, { reloadAfter = false, done } = {}) => {
    setBusy(true);
    setMessage(null);
    const response = await fn();
    if (response.error) {
      setBusy(false);
      setMessage({ error: true, text: response.error });
      return false;
    }
    if (reloadAfter) await reload();
    else setData(response.data);
    setBusy(false);
    if (done || response.message)
      setMessage({ error: false, text: done || response.message });
    return true;
  };
  const setProducts = (ids, body) =>
    run(() => setBranchProductsService(branchId, { products: ids, ...body }));

  const sections = useMemo(() => {
    if (!data) return [];
    const byId = new Map(data.products.map((p) => [p._id, p]));
    const q = search.trim().toLowerCase();
    const shown = (p) =>
      (!q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)) &&
      (listedFilter === 'all' ||
        (listedFilter === 'listed' ? p.listed : !p.listed));
    const list = data.groups.map((g) => {
      const all = g.products.map((id) => byId.get(id)).filter(Boolean);
      return { group: g, all, rows: all.filter(shown) };
    });
    const other = data.products.filter((p) => !p.group);
    list.push({ group: null, all: other, rows: other.filter(shown) });
    return list.filter(
      (s) =>
        groupFilter === 'all' ||
        (groupFilter === OTHER ? !s.group : s.group?._id === groupFilter)
    );
  }, [data, search, listedFilter, groupFilter]);

  if (error)
    return (
      <div className="flex flex-col gap-3">
        <button type="button" onClick={onBack} className={`${btn} self-start`}>
          <FaArrowLeft className="inline mr-1" /> All branches
        </button>
        <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      </div>
    );
  if (!data) return <Spinner />;

  const { branch, canEditGroups, maxPrepMinutes } = data;
  const link = linkFor(data.link.company, branch.slug);
  const tabs = [
    {
      id: 'products',
      label: 'Products',
      note: `${branch.listed} of ${data.products.length} listed`,
    },
    {
      id: 'settings',
      label: 'Store settings',
      note: data.settings.saved
        ? `Changed by ${data.settings.updatedBy}`
        : 'Using the defaults',
    },
    { id: 'link', label: 'Store link', note: link ? 'Set' : 'Not set up yet' },
    {
      id: 'location',
      label: 'Location',
      note: branch.location
        ? branch.location.city || 'On the map'
        : 'No map pin',
    },
    {
      id: 'payouts',
      label: 'Payouts',
      note:
        branch.paidTo === 'branch'
          ? 'Its own account'
          : branch.paidTo === 'company'
            ? 'The company account'
            : 'Not set up yet',
    },
  ];
  const current = currentTab(tabs, tab);
  // the group sections: folded or not (remembered on this device); all open while searching
  const searching = search.trim() !== '';
  const isOpen = (key) =>
    openNow.has(key) ? openNow.get(key) : storedOpen(`group-${key}`, true);
  const setOpenFor = (key, open) =>
    setOpenNow((m) => new Map(m).set(key, open));
  const sectionKeys = sections
    .filter((x) => x.all.length || x.group)
    .map((x) => x.group?._id || OTHER);
  const setAllOpen = (open) => {
    const next = new Map(openNow);
    for (const key of sectionKeys) {
      writeOpen(`group-${key}`, open);
      next.set(key, open);
    }
    setOpenNow(next);
  };
  const selectedIds = [...selected];
  const toggleSelected = (id) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  // made-to-order products among these (only they can have a branch time)
  const madeToOrderIds = (ids) =>
    ids.filter((id) => data.products.find((p) => p._id === id)?.madeToOrder);
  const listable = (ids) =>
    ids.filter(
      (id) => data.products.find((p) => p._id === id)?.stock !== 'gone'
    );

  const switchStore = async (enabled) => {
    if (!enabled) {
      const yes = await confirm({
        title: 'Turn the store off',
        message: `Turn the online store off at ${branch.name}? Customers can't order from it until it is turned on again.`,
        confirmText: 'Turn off',
        danger: true,
      });
      if (!yes) return;
    }
    run(() => setBranchStoreEnabledService(branchId, enabled));
  };
  const switchKiosk = async (enabled) => {
    if (!enabled) {
      const yes = await confirm({
        title: 'Turn kiosk ordering off',
        message: `Stop taking orders on the self-service kiosks at ${branch.name}? The kiosks ask customers to order at the counter until it is turned on again.`,
        confirmText: 'Turn off',
        danger: true,
      });
      if (!yes) return;
    }
    run(() => setBranchKioskService(branchId, enabled));
  };

  const moveGroup = (index, by) => {
    const ids = data.groups.map((g) => g._id);
    const [g] = ids.splice(index, 1);
    ids.splice(index + by, 0, g);
    run(() => orderStoreGroupsService(ids), { reloadAfter: true });
  };
  // swap with the next product up / down that is sold at this branch (the group is shared, so it
  // can hold products this branch does not sell)
  const here = new Set(data.products.map((p) => p._id));
  const neighbour = (group, id, by) => {
    const ids = group.products;
    for (let j = ids.indexOf(id) + by; j >= 0 && j < ids.length; j += by) {
      if (here.has(ids[j])) return j;
    }
    return -1;
  };
  const moveProduct = (group, id, by) => {
    const ids = [...group.products];
    const i = ids.indexOf(id);
    const j = neighbour(group, id, by);
    if (i < 0 || j < 0) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    run(() => updateStoreGroupService(group._id, { products: ids }), {
      reloadAfter: true,
    });
  };
  const removeGroup = async (g) => {
    const yes = await confirm({
      title: 'Remove the group',
      message: `Remove "${g.name}" at every branch? Its products stay listed, under "Other".`,
      confirmText: 'Remove',
      danger: true,
    });
    if (yes)
      run(() => deleteStoreGroupService(g._id), {
        reloadAfter: true,
        done: 'Group removed.',
      });
  };

  return (
    <div className="flex flex-col gap-4">
      {confirmModal}
      <button type="button" onClick={onBack} className={`${btn} self-start`}>
        <FaArrowLeft className="inline mr-1" /> All branches
      </button>

      <section className="rounded-xl border border-gray-border bg-white p-3 flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">{branch.name}</h2>
            <StatusBadge status={branch.status} />
          </div>
          <p className="text-xs text-text-gray">
            {branch.listed} product{branch.listed === 1 ? '' : 's'} listed
            {branch.missing.length
              ? ` · still needed: ${branch.missing.map((m) => MISSING[m] || m).join(', ')}`
              : ''}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <label className="flex items-center gap-2 text-sm">
            Store {branch.enabled ? 'on' : 'off'}
            <Switch
              on={branch.enabled}
              disabled={busy}
              onChange={switchStore}
              label="Online store at this branch"
            />
          </label>
          {plan.has('self_service') && (
            <label
              className="flex items-center gap-2 text-sm"
              title="Ordering on this branch's self-service kiosks. Works with the online store off."
            >
              Kiosk ordering {branch.kioskOn ? 'on' : 'off'}
              <Switch
                on={branch.kioskOn}
                disabled={busy}
                onChange={switchKiosk}
                label="Self-service kiosk ordering at this branch"
              />
            </label>
          )}
        </div>
      </section>

      {message && (
        <p
          className={`text-sm ${message.error ? 'text-red-700' : 'text-text-gray'}`}
        >
          {message.text}
        </p>
      )}

      <StoreTabs
        name="branch-store"
        tabs={tabs}
        current={current}
        onPick={pickTab}
      >
        {current === 'products' && (
          <div className="p-3 flex flex-col gap-4">
            {canEditGroups && (
              <div className="flex flex-col gap-1">
                <form
                  className="flex flex-wrap items-center gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (
                      await run(() => createStoreGroupService(newGroup), {
                        reloadAfter: true,
                        done: 'Group added.',
                      })
                    )
                      setNewGroup('');
                  }}
                >
                  <input
                    value={newGroup}
                    onChange={(e) => setNewGroup(e.target.value)}
                    maxLength={40}
                    placeholder="New group name"
                    aria-label="New group name"
                    className="w-56 rounded-lg border border-gray-border px-2 py-1 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy || !newGroup.trim()}
                    className="rounded-lg bg-brand-green text-white px-3 py-1 text-sm disabled:opacity-50"
                  >
                    Add group
                  </button>
                </form>
                <p className="text-xs text-text-gray">
                  Store groups arrange products in the customer app (Breakfast,
                  Drinks, Cakes…). They are shared by every branch; each branch
                  lists what it sells and can hide a group. Order, rename and
                  remove them on each group below.
                </p>
              </div>
            )}
            <section className="flex flex-wrap items-center gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products"
                aria-label="Search products"
                className="w-56 rounded-lg border border-gray-border px-2 py-1 text-sm"
              />
              <select
                value={listedFilter}
                onChange={(e) => setListedFilter(e.target.value)}
                aria-label="Listed or not"
                className="rounded-lg border border-gray-border px-2 py-1 text-sm"
              >
                <option value="all">Listed and not</option>
                <option value="listed">Listed online</option>
                <option value="not">Not listed</option>
              </select>
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                aria-label="Group"
                className="rounded-lg border border-gray-border px-2 py-1 text-sm"
              >
                <option value="all">Every group</option>
                {data.groups.map((g) => (
                  <option key={g._id} value={g._id}>
                    {g.name}
                  </option>
                ))}
                <option value={OTHER}>Other</option>
              </select>
              {sectionKeys.length > 1 && (
                <span className="ml-auto flex gap-1">
                  <button
                    type="button"
                    className={btn}
                    disabled={searching}
                    onClick={() => setAllOpen(true)}
                  >
                    Open all groups
                  </button>
                  <button
                    type="button"
                    className={btn}
                    disabled={searching}
                    onClick={() => setAllOpen(false)}
                  >
                    Fold all groups
                  </button>
                </span>
              )}
            </section>

            {selectedIds.length > 0 && (
              <section className="sticky top-16 z-10 rounded-xl border border-brand-green/40 bg-green-shadow7/30 p-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">
                  {selectedIds.length} selected
                </span>
                <button
                  type="button"
                  className={btn}
                  disabled={busy || !listable(selectedIds).length}
                  onClick={() =>
                    setProducts(listable(selectedIds), { listed: true })
                  }
                >
                  List online
                </button>
                <button
                  type="button"
                  className={btn}
                  disabled={busy}
                  onClick={() => setProducts(selectedIds, { listed: false })}
                >
                  Unlist
                </button>
                {madeToOrderIds(selectedIds).length > 0 && (
                  <PrepSetter
                    label="Branch time"
                    max={maxPrepMinutes}
                    disabled={busy}
                    onSet={(m) =>
                      setProducts(madeToOrderIds(selectedIds), {
                        prepMinutes: m,
                      })
                    }
                  />
                )}
                {canEditGroups && data.groups.length > 0 && (
                  <select
                    value=""
                    disabled={busy}
                    aria-label="Move to group"
                    onChange={(e) => {
                      const target = e.target.value;
                      if (!target) return;
                      if (target === OTHER) {
                        const inGroups = data.groups.filter((g) =>
                          g.products.some((id) => selected.has(id))
                        );
                        run(
                          async () => {
                            const results = await Promise.all(
                              inGroups.map((g) =>
                                updateStoreGroupService(g._id, {
                                  remove: g.products.filter((id) =>
                                    selected.has(id)
                                  ),
                                })
                              )
                            );
                            return results.find((r) => r.error) || {};
                          },
                          { reloadAfter: true }
                        );
                      } else {
                        run(
                          () =>
                            updateStoreGroupService(target, {
                              add: selectedIds,
                            }),
                          { reloadAfter: true }
                        );
                      }
                    }}
                    className="rounded-lg border border-gray-border px-2 py-1 text-xs"
                  >
                    <option value="">Move to group…</option>
                    {data.groups.map((g) => (
                      <option key={g._id} value={g._id}>
                        {g.name}
                      </option>
                    ))}
                    <option value={OTHER}>Other (no group)</option>
                  </select>
                )}
                <button
                  type="button"
                  className={btn}
                  onClick={() => setSelected(new Set())}
                >
                  Clear
                </button>
              </section>
            )}

            {data.products.length === 0 && (
              <p className="text-sm text-text-gray">
                No products are sold at this branch yet. Make products available
                here in My products first.
              </p>
            )}

            {sections.map(({ group, all, rows }) => {
              if (!all.length && !group) return null;
              const index = group
                ? data.groups.findIndex((g) => g._id === group._id)
                : -1;
              const key = group?._id || OTHER;
              const ids = all.map((p) => p._id);
              const listedCount = all.filter((p) => p.listed).length;
              return (
                <StoreSection
                  key={key}
                  storageKey={`group-${key}`}
                  level={3}
                  className={group?.hidden ? 'opacity-70' : ''}
                  open={isOpen(key)}
                  onOpenChange={(v) => setOpenFor(key, v)}
                  forceOpen={searching}
                  title={group ? group.name : 'Other'}
                  summary={
                    <>
                      {listedCount} of {all.length} listed
                      {group?.hidden && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-text-gray">
                          <FaEyeSlash aria-hidden="true" /> Hidden at this
                          branch
                        </span>
                      )}
                    </>
                  }
                  titleNode={
                    group && renaming && renaming.id === group._id ? (
                      <form
                        className="flex items-center gap-1"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (
                            await run(
                              () =>
                                updateStoreGroupService(group._id, {
                                  name: renaming.name,
                                }),
                              { reloadAfter: true }
                            )
                          )
                            setRenaming(null);
                        }}
                      >
                        <input
                          autoFocus
                          value={renaming.name}
                          maxLength={40}
                          onChange={(e) =>
                            setRenaming({ ...renaming, name: e.target.value })
                          }
                          aria-label="Group name"
                          className="w-44 rounded border border-gray-border px-1.5 py-0.5 text-sm"
                        />
                        <button type="submit" className={btn} disabled={busy}>
                          Save
                        </button>
                        <button
                          type="button"
                          className={btn}
                          onClick={() => setRenaming(null)}
                        >
                          Cancel
                        </button>
                      </form>
                    ) : null
                  }
                  actions={
                    <>
                      <button
                        type="button"
                        className={btn}
                        disabled={busy || !listable(ids).length}
                        onClick={() =>
                          setProducts(listable(ids), { listed: true })
                        }
                      >
                        List all
                      </button>
                      <button
                        type="button"
                        className={btn}
                        disabled={busy || !ids.length}
                        onClick={() => setProducts(ids, { listed: false })}
                      >
                        Unlist all
                      </button>
                      {madeToOrderIds(ids).length > 0 && (
                        <PrepSetter
                          label="Branch time for all"
                          max={maxPrepMinutes}
                          disabled={busy}
                          onSet={(m) =>
                            setProducts(madeToOrderIds(ids), { prepMinutes: m })
                          }
                        />
                      )}
                      {group && (
                        <button
                          type="button"
                          className={btn}
                          disabled={busy}
                          onClick={() =>
                            run(() =>
                              setGroupHiddenService(
                                branchId,
                                group._id,
                                !group.hidden
                              )
                            )
                          }
                        >
                          {group.hidden ? 'Show here' : 'Hide here'}
                        </button>
                      )}
                      {group && canEditGroups && (
                        <>
                          <button
                            type="button"
                            className={iconBtn}
                            disabled={busy || index === 0}
                            onClick={() => moveGroup(index, -1)}
                            aria-label="Move group up"
                            title="Move group up"
                          >
                            <FaArrowUp />
                          </button>
                          <button
                            type="button"
                            className={iconBtn}
                            disabled={busy || index === data.groups.length - 1}
                            onClick={() => moveGroup(index, 1)}
                            aria-label="Move group down"
                            title="Move group down"
                          >
                            <FaArrowDown />
                          </button>
                          <button
                            type="button"
                            className={iconBtn}
                            disabled={busy}
                            onClick={() =>
                              setRenaming({ id: group._id, name: group.name })
                            }
                            aria-label="Rename group"
                            title="Rename group"
                          >
                            <FaPen />
                          </button>
                          <button
                            type="button"
                            className={iconBtn}
                            disabled={busy}
                            onClick={() => removeGroup(group)}
                            aria-label="Remove group"
                            title="Remove group"
                          >
                            <FaTrashAlt />
                          </button>
                        </>
                      )}
                    </>
                  }
                >
                  {rows.length === 0 ? (
                    <p className="p-3 text-xs text-text-gray">
                      {all.length
                        ? 'Nothing matches the filters.'
                        : 'No products of this branch in this group yet.'}
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-xs uppercase tracking-wide text-text-gray">
                            <th className="px-3 py-2 w-8">
                              <input
                                type="checkbox"
                                aria-label="Select all in this group"
                                checked={rows.every((p) => selected.has(p._id))}
                                onChange={(e) =>
                                  setSelected((s) => {
                                    const next = new Set(s);
                                    for (const p of rows) {
                                      if (e.target.checked) next.add(p._id);
                                      else next.delete(p._id);
                                    }
                                    return next;
                                  })
                                }
                              />
                            </th>
                            <th className="px-3 py-2 font-medium">Product</th>
                            <th className="px-3 py-2 font-medium">
                              Listed online
                            </th>
                            <th
                              className="px-3 py-2 font-medium"
                              title="Made to order is set on the product. Type a time here for this branch only."
                            >
                              Preparation
                            </th>
                            {group && canEditGroups && (
                              <th className="px-3 py-2" aria-label="Order" />
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((p) => {
                            const stock = STOCK[p.stock];
                            return (
                              <tr
                                key={p._id}
                                className="border-t border-gray-border"
                              >
                                <td className="px-3 py-2">
                                  <input
                                    type="checkbox"
                                    aria-label={`Select ${p.name}`}
                                    checked={selected.has(p._id)}
                                    onChange={() => toggleSelected(p._id)}
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <span className="font-medium capitalize">
                                    {p.name}
                                  </span>
                                  <span className="block text-xs text-text-gray capitalize">
                                    {p.category}
                                  </span>
                                  {stock && (
                                    <span
                                      className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${stock.className}`}
                                    >
                                      {stock.label}
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  <Switch
                                    on={p.listed}
                                    disabled={
                                      busy || (p.stock === 'gone' && !p.listed)
                                    }
                                    onChange={(on) =>
                                      setProducts([p._id], { listed: on })
                                    }
                                    label={`List ${p.name} online`}
                                  />
                                </td>
                                <td className="px-3 py-2">
                                  <PrepCell
                                    key={`${p.madeToOrder}-${p.branchPrepMinutes}-${p.productPrepMinutes}`}
                                    product={p}
                                    max={maxPrepMinutes}
                                    disabled={busy}
                                    onSave={(m) =>
                                      setProducts([p._id], { prepMinutes: m })
                                    }
                                  />
                                </td>
                                {group && canEditGroups && (
                                  <td className="px-3 py-2 whitespace-nowrap">
                                    <button
                                      type="button"
                                      className={iconBtn}
                                      disabled={
                                        busy || neighbour(group, p._id, -1) < 0
                                      }
                                      onClick={() =>
                                        moveProduct(group, p._id, -1)
                                      }
                                      aria-label={`Move ${p.name} up`}
                                    >
                                      <FaArrowUp />
                                    </button>
                                    <button
                                      type="button"
                                      className={iconBtn}
                                      disabled={
                                        busy || neighbour(group, p._id, 1) < 0
                                      }
                                      onClick={() =>
                                        moveProduct(group, p._id, 1)
                                      }
                                      aria-label={`Move ${p.name} down`}
                                    >
                                      <FaArrowDown />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </StoreSection>
              );
            })}
          </div>
        )}

        {current === 'settings' && (
          <StoreSettings
            key={data.settings.updatedAt || 'defaults'}
            branch={branch}
            settings={data.settings}
            confirm={confirm}
            onSaved={(next, text) => {
              setData(next);
              setMessage({ error: false, text });
            }}
          />
        )}

        {current === 'link' && (
          <div className="p-3 flex flex-col gap-3">
            <p className="text-xs text-text-gray">
              Share it, or print the QR code for the counter: it opens this
              branch in the customer app.
            </p>
            {data.link.company ? (
              <LinkPartEditor
                key={branch.slug || 'none'}
                label="This branch in the link"
                prefix={linkPrefix(data.link.company)}
                saved={branch.slug}
                suggestion={branch.slugSuggestion}
                canEdit
                busy={busy}
                confirm={confirm}
                onSave={(slug) =>
                  run(() => setBranchLinkService(branchId, slug))
                }
              />
            ) : (
              <p className="text-sm text-text-gray">
                {data.link.canEditCompany
                  ? 'Set your business in the links first, on the overview (All branches).'
                  : 'An admin sets your business in the links first.'}
              </p>
            )}
            {linkFor(data.link.company, branch.slug) && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="break-all">
                    {linkFor(data.link.company, branch.slug)}
                  </span>
                  <CopyLink link={linkFor(data.link.company, branch.slug)} />
                </div>
                <StoreQr
                  link={linkFor(data.link.company, branch.slug)}
                  branchName={branch.name}
                  businessName={data.link.company}
                />
              </div>
            )}
          </div>
        )}

        {current === 'location' && (
          <StoreLocation
            key={JSON.stringify(branch.location)}
            branchId={branchId}
            data={data}
            confirm={confirm}
            onSaved={(next, text) => {
              setData(next);
              setMessage({ error: false, text });
            }}
          />
        )}

        {current === 'payouts' && (
          <BranchPayout
            branch={branch}
            canManage={data.canManagePayouts}
            companyHasPayout={data.companyHasPayout}
            feePercent={data.smartcoFeePercent}
            confirm={confirm}
            onSaved={(next, text) => {
              setData(next);
              setMessage({ error: false, text });
            }}
          />
        )}
      </StoreTabs>
    </div>
  );
};

export default BranchStore;
