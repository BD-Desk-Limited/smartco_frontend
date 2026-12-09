'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaDownload, FaSyncAlt } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ExportContent from '@/components/account/common/ExportContent';
import ItemBreakdownTable from '@/components/account/common/item-breakdown/ItemBreakdownTable';
import { getAllDocuments } from '@/utilities/indexedDBManagement';
import {
  offlineDetails,
  offlineItems,
  offlinePayments,
} from '@/utilities/offlineItems';
import { methodLabel } from '@/utilities/paymentMethods';
import { fetchProductsDataFromIndexedDB } from '@/components/account/seller/sales-point/productFetchManagement';
import { ProductCard } from '@/components/account/admin/reports/components/sales-reports/sales-details/SalesDetails';
import { useAuth } from '@/contexts/authContext';

/*
  Sales still on this device (made offline, or not yet sent): they are not on the server, so the
  reports do not have them yet. Lists them, and the items they used (Item Sales Breakdown, worked
  out here from the till's product list: utilities/offlineItems.js), so stock can be counted
  against them while offline. Once a sale reaches the server it leaves this list and shows in the
  reports. Only this device's sales: open it on the till itself.
  As in the sales reports, three views of the same sales: Item sales (the items they used), Sales
  details (each product with the choices made) and Payment types (the money taken per method, to
  reconcile the drawer offline); utilities/offlineItems.jsx. Each can be narrowed to one seller.
*/
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
const money = (value, symbol) =>
  `${symbol || ''}${Number(value || 0).toLocaleString('en', { maximumFractionDigits: 2 })}`;
const TYPE_LABEL = { packaging: 'Packaging' };
const VIEWS = [
  { key: 'items', label: 'Item sales' },
  { key: 'details', label: 'Sales details' },
  { key: 'payments', label: 'Payment types' },
];
const OPEN_FIRST = 3; // Sales details: the best sellers start open

// the seller's name: stamped on the sale at checkout; older sales: the sellers who signed in on
// this till (sellersInfo), or the person signed in now
const sellerNames = (user) => {
  const names = new Map();
  try {
    for (const s of JSON.parse(localStorage.getItem('sellersInfo')) || []) {
      if (s?._id && s.name) names.set(String(s._id), s.name);
    }
  } catch {
    // unreadable: names come from the sales themselves
  }
  const me = user?._id || user?.id;
  if (me && user?.fullName) names.set(String(me), user.fullName);
  return names;
};

const OfflineSales = () => {
  const [state, setState] = useState(null); // { sales, products, error }
  const [version, setVersion] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [showSales, setShowSales] = useState(false);
  const [view, setView] = useState('items');
  const [seller, setSeller] = useState(''); // '' : every seller
  const [opened, setOpened] = useState({}); // Sales details: product id -> open
  const { user } = useAuth();

  useEffect(() => {
    let live = true;
    Promise.all([
      getAllDocuments('pending-transactions').catch((e) => ({ error: e })),
      fetchProductsDataFromIndexedDB(),
    ]).then(([pending, list]) => {
      if (!live) return;
      setState({
        all: pending?.data || [],
        names: sellerNames(user),
        products: list?.products || [],
        error: pending?.error
          ? String(pending.error.message || pending.error)
          : null,
      });
    });
    return () => {
      live = false;
    };
  }, [version, user]);

  // the sellers with sales here, and the sales of the one chosen
  const sellers = useMemo(() => {
    const list = new Map();
    for (const sale of state?.all || []) {
      const id = String(sale.seller || '');
      if (!id || list.has(id)) continue;
      list.set(id, {
        id,
        name:
          sale.sellerName || state.names.get(id) || `Staff …${id.slice(-4)}`,
      });
    }
    return [...list.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [state]);
  const sellerName = sellers.find((x) => x.id === seller)?.name || '';
  const sales = useMemo(
    () =>
      (state?.all || []).filter(
        (x) => !seller || String(x.seller || '') === seller
      ),
    [state, seller]
  );
  const breakdown = useMemo(
    () => (state ? offlineItems(sales, state.products) : null),
    [state, sales]
  );
  const details = useMemo(
    () => (state ? offlineDetails(sales, state.products) : null),
    [state, sales]
  );
  const payments = useMemo(() => offlinePayments(sales), [sales]);
  if (!state) return <Spinner />;

  const symbol = state.products[0]?.currency || '';
  const times = sales
    .map((s) => s.orderCompletedAt || s.persistedAt)
    .filter(Boolean)
    .map((t) => new Date(t).getTime());
  const first = times.length ? new Date(Math.min(...times)) : null;
  const last = times.length ? new Date(Math.max(...times)) : null;
  const total = sales.reduce((s, x) => s + (Number(x.totalAmount) || 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-black">
            Sales waiting on this device: {sales.length}
          </h2>
          <p className="text-sm text-text-gray">
            {sales.length
              ? `${when(first)} to ${when(last)} · ${money(total, symbol)} in all. They are not on the server yet, so the reports do not count them; they leave this list once they reach it.`
              : 'Every sale made on this device has reached the server: the reports have them all.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setVersion((v) => v + 1)}
            className="h-9 px-3 rounded-md border border-gray-border text-sm flex items-center gap-2"
          >
            <FaSyncAlt /> Check again
          </button>
          {(view === 'items'
            ? breakdown.rows.length
            : view === 'details'
              ? details.products.length
              : payments.methods.length + payments.nothingCollected.checkouts) >
            0 && (
            <button
              type="button"
              onClick={() => setExporting(true)}
              className="h-9 px-3 rounded-md border border-gray-border text-sm flex items-center gap-2"
            >
              <FaDownload /> Export
            </button>
          )}
        </div>
      </div>
      {state.error && (
        <p className="text-sm text-error">
          Could not read this device&apos;s saved sales: {state.error}
        </p>
      )}

      {state.all.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="View"
            className="inline-flex rounded-md border border-gray-border overflow-hidden"
          >
            {VIEWS.map((v) => (
              <button
                key={v.key}
                type="button"
                role="tab"
                aria-selected={view === v.key}
                onClick={() => setView(v.key)}
                className={`px-4 h-9 text-sm ${view === v.key ? 'bg-brand-blue text-white font-semibold' : 'bg-white text-text-gray hover:text-brand-blue'}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          {sellers.length > 0 && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-text-gray">Seller</span>
              <select
                value={seller}
                onChange={(e) => setSeller(e.target.value)}
                className="h-9 rounded-md border border-gray-border px-2 text-sm min-w-[10rem]"
              >
                <option value="">All sellers ({state.all.length})</option>
                {sellers.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} (
                    {
                      state.all.filter((s) => String(s.seller || '') === x.id)
                        .length
                    }
                    )
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {sales.length > 0 && view === 'details' && (
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-text-black">
            What was sold, with the choices made
            {sellerName ? ` · ${sellerName}` : ''}
          </h3>
          <p className="text-xs text-text-gray">
            {details.totals.products} product
            {details.totals.products === 1 ? '' : 's'} · {details.totals.units}{' '}
            units · {money(details.totals.revenue, symbol)} without tax. Open a
            product to see its choices.
          </p>
          <ul className="flex flex-col gap-2">
            {details.products.map((p, i) => {
              const open = opened[p.product._id] ?? i < OPEN_FIRST;
              return (
                <ProductCard
                  key={p.product._id}
                  p={p}
                  money={(v) => money(v, symbol)}
                  open={open}
                  onToggle={() =>
                    setOpened((o) => ({ ...o, [p.product._id]: !open }))
                  }
                />
              );
            })}
          </ul>
        </section>
      )}

      {sales.length > 0 && view === 'payments' && (
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-text-black">
            Money taken, by payment type{sellerName ? ` · ${sellerName}` : ''}
          </h3>
          <p className="text-xs text-text-gray">
            What these checkouts collected, per method: count the cash drawer
            and check the terminal slips against it.
          </p>
          <div className="overflow-x-auto rounded-md border border-gray-border">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs text-text-gray">
                <tr>
                  <th className="p-2">Payment type</th>
                  <th className="p-2 text-right">Checkouts</th>
                  <th className="p-2 text-right">Amount</th>
                  <th className="p-2 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-border">
                {payments.methods.map((m) => (
                  <tr key={m.method}>
                    <td className="p-2">{methodLabel(m.method)}</td>
                    <td className="p-2 text-right">{m.checkouts}</td>
                    <td className="p-2 text-right font-medium">
                      {money(m.amount, symbol)}
                    </td>
                    <td className="p-2 text-right text-text-gray">
                      {payments.collected
                        ? Math.round((m.amount / payments.collected) * 1000) /
                          10
                        : 0}
                      %
                    </td>
                  </tr>
                ))}
                {!payments.methods.length && (
                  <tr>
                    <td colSpan={4} className="p-3 text-center text-text-gray">
                      No money was taken at these checkouts.
                    </td>
                  </tr>
                )}
              </tbody>
              {payments.methods.length > 0 && (
                <tfoot className="border-t border-gray-border font-semibold">
                  <tr>
                    <td className="p-2">Total collected</td>
                    <td className="p-2 text-right">{payments.checkouts}</td>
                    <td className="p-2 text-right">
                      {money(payments.collected, symbol)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          {payments.nothingCollected.checkouts > 0 && (
            <p className="text-xs rounded-md bg-amber-50 text-amber-900 px-3 py-2">
              {payments.nothingCollected.checkouts} checkout
              {payments.nothingCollected.checkouts === 1 ? '' : 's'} collected
              nothing (scheduled to pay later; orders worth{' '}
              {money(payments.nothingCollected.value, symbol)}).
            </p>
          )}
        </section>
      )}

      {sales.length > 0 && view === 'items' && (
        <>
          {breakdown.withoutPackaging && (
            <p className="text-xs rounded-md bg-amber-50 text-amber-900 px-3 py-2">
              The till&apos;s product list here is older than packaging being
              included with it, so packaging is not counted. Refresh the list
              (Products on this device) to include it.
            </p>
          )}
          {breakdown.unknownProducts > 0 && (
            <p className="text-xs rounded-md bg-amber-50 text-amber-900 px-3 py-2">
              {breakdown.unknownProducts} item
              {breakdown.unknownProducts === 1 ? ' is' : 's are'} for products
              no longer in the till&apos;s list, so not counted below.
            </p>
          )}
          <section className="flex flex-col gap-2">
            <h3 className="font-semibold text-text-black">
              Items these sales used{sellerName ? ` · ${sellerName}` : ''}
            </h3>
            <ItemBreakdownTable
              rows={breakdown.rows}
              types={['', 'packaging']}
              emptyMessage="These sales used no stocked items."
            />
          </section>
        </>
      )}

      {sales.length > 0 && (
        <section className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setShowSales((v) => !v)}
            aria-expanded={showSales}
            className="self-start text-sm text-brand-blue hover:underline"
          >
            {showSales ? 'Hide the sales' : `Show the ${sales.length} sales`}
          </button>
          {showSales && (
            <ul className="flex flex-col divide-y divide-gray-border rounded-md border border-gray-border text-sm">
              {sales.map((s, i) => (
                <li
                  key={s.orderId || i}
                  className="flex flex-wrap justify-between gap-2 px-3 py-2"
                >
                  <span>
                    <span className="font-medium">{s.orderId || 'Sale'}</span>
                    <span className="block text-xs text-text-gray">
                      {when(s.orderCompletedAt || s.persistedAt)} ·{' '}
                      {(s.items || []).reduce(
                        (n, it) => n + (Number(it.quantity) || 0),
                        0
                      )}{' '}
                      item(s)
                      {!seller && s.seller
                        ? ` · ${sellers.find((x) => x.id === String(s.seller))?.name || ''}`
                        : ''}
                    </span>
                  </span>
                  <span className="font-semibold">
                    {money(s.totalAmount, symbol)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {seller && !sales.length && (
        <p className="text-sm text-text-gray">
          No sales waiting from this seller.
        </p>
      )}

      {exporting && view === 'details' && (
        <div className="inset-0 fixed bg-black bg-opacity-60 z-[80] flex justify-center items-center">
          <ExportContent
            title="Export the offline sales details"
            fileName={`offline-sales-details_${new Date().toISOString().slice(0, 10)}`}
            metadata={{
              Report: 'Sales Details (offline: sales still on this device)',
              Seller: sellerName || 'All sellers',
              Sales: String(sales.length),
              From: when(first),
              To: when(last),
              Revenue:
                "the till's line value without tax (price + the options' extra charges)",
              Generated: new Date().toLocaleString(),
            }}
            data={details.products.flatMap((p) => [
              {
                Product: p.product.name.toUpperCase(),
                Category: p.product.category,
                Component: '',
                Choice: '(all)',
                Units: p.units,
                'Share %': 100,
                'Extra charges': '',
                Revenue: p.revenue,
              },
              ...p.groups.flatMap((g) => [
                ...g.choices.map((c) => ({
                  Product: p.product.name.toUpperCase(),
                  Category: p.product.category,
                  Component: g.name,
                  Choice: c.material.name.toUpperCase(),
                  Units: c.units,
                  'Share %': c.share,
                  'Extra charges': c.extra,
                  Revenue: '',
                })),
                ...(g.optional && g.name !== 'Other choices'
                  ? [
                      {
                        Product: p.product.name.toUpperCase(),
                        Category: p.product.category,
                        Component: g.name,
                        Choice: 'None chosen',
                        Units: g.none,
                        'Share %': p.units
                          ? Math.round((g.none / p.units) * 1000) / 10
                          : 0,
                        'Extra charges': '',
                        Revenue: '',
                      },
                    ]
                  : []),
              ]),
            ])}
            totals={{
              Product: 'Total',
              Category: '',
              Component: '',
              Choice: '',
              Units: details.totals.units,
              'Share %': '',
              'Extra charges': '',
              Revenue: details.totals.revenue,
            }}
            onClose={() => setExporting(false)}
          />
        </div>
      )}

      {exporting && view === 'payments' && (
        <div className="inset-0 fixed bg-black bg-opacity-60 z-[80] flex justify-center items-center">
          <ExportContent
            title="Export the offline payment types"
            fileName={`offline-payment-types_${new Date().toISOString().slice(0, 10)}`}
            metadata={{
              Report:
                'Sales by Payment Type (offline: sales still on this device)',
              Seller: sellerName || 'All sellers',
              Sales: String(sales.length),
              From: when(first),
              To: when(last),
              'Nothing collected': `${payments.nothingCollected.checkouts} checkout(s), orders worth ${payments.nothingCollected.value}`,
              Generated: new Date().toLocaleString(),
            }}
            data={payments.methods.map((m) => ({
              'Payment type': methodLabel(m.method),
              Checkouts: m.checkouts,
              Amount: m.amount,
            }))}
            totals={{
              'Payment type': 'Total collected',
              Checkouts: payments.checkouts,
              Amount: payments.collected,
            }}
            onClose={() => setExporting(false)}
          />
        </div>
      )}

      {exporting && view === 'items' && (
        <div className="inset-0 fixed bg-black bg-opacity-60 z-[80] flex justify-center items-center">
          <ExportContent
            title="Export the offline item breakdown"
            fileName={`offline-item-breakdown_${new Date().toISOString().slice(0, 10)}`}
            metadata={{
              Report:
                'Item Sales Breakdown (offline: sales still on this device)',
              Seller: sellerName || 'All sellers',
              Sales: String(sales.length),
              From: when(first),
              To: when(last),
              Note: 'not yet on the server; worked out from the till’s product list',
              Generated: new Date().toLocaleString(),
            }}
            data={breakdown.rows.map((r) => ({
              Item: r.material.name.toUpperCase(),
              Type: TYPE_LABEL[r.material.type] || '',
              Unit: r.material.unit,
              'Used by sales': r.sold,
              'Given as rewards': r.rewards,
              Total: r.total,
              Sales: r.sales,
            }))}
            totals={null}
            onClose={() => setExporting(false)}
          />
        </div>
      )}
    </div>
  );
};

export default OfflineSales;
