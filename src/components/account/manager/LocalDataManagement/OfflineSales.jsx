'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaDownload, FaSyncAlt } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ExportContent from '@/components/account/common/ExportContent';
import ItemBreakdownTable from '@/components/account/common/item-breakdown/ItemBreakdownTable';
import { getAllDocuments } from '@/utilities/indexedDBManagement';
import { offlineItems } from '@/utilities/offlineItems';
import { fetchProductsDataFromIndexedDB } from '@/components/account/seller/sales-point/productFetchManagement';

/*
  Sales still on this device (made offline, or not yet sent): they are not on the server, so the
  reports do not have them yet. Lists them, and the items they used (Item Sales Breakdown, worked
  out here from the till's product list: utilities/offlineItems.js), so stock can be counted
  against them while offline. Once a sale reaches the server it leaves this list and shows in the
  reports. Only this device's sales: open it on the till itself.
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

const OfflineSales = () => {
  const [state, setState] = useState(null); // { sales, products, error }
  const [version, setVersion] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [showSales, setShowSales] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([
      getAllDocuments('pending-transactions').catch((e) => ({ error: e })),
      fetchProductsDataFromIndexedDB(),
    ]).then(([pending, list]) => {
      if (!live) return;
      setState({
        sales: pending?.data || [],
        products: list?.products || [],
        error: pending?.error
          ? String(pending.error.message || pending.error)
          : null,
      });
    });
    return () => {
      live = false;
    };
  }, [version]);

  const breakdown = useMemo(
    () => (state ? offlineItems(state.sales, state.products) : null),
    [state]
  );
  if (!state) return <Spinner />;

  const { sales } = state;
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
          {breakdown.rows.length > 0 && (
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

      {sales.length > 0 && (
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
              Items these sales used
            </h3>
            <ItemBreakdownTable
              rows={breakdown.rows}
              types={['', 'packaging']}
              emptyMessage="These sales used no stocked items."
            />
          </section>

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
        </>
      )}

      {exporting && (
        <div className="inset-0 fixed bg-black bg-opacity-60 z-[80] flex justify-center items-center">
          <ExportContent
            title="Export the offline item breakdown"
            fileName={`offline-item-breakdown_${new Date().toISOString().slice(0, 10)}`}
            metadata={{
              Report:
                'Item Sales Breakdown (offline: sales still on this device)',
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
