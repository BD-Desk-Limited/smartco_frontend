'use client';
import React, { useEffect, useMemo, useState } from 'react';
import { FaCheckCircle, FaExchangeAlt, FaSyncAlt } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ResponsiveTable from '@/components/account/admin/ui/ResponsiveTable';
import { getProductsByBranchIdService } from '@/services/productsServices';
import {
  fetchProductsDataFromIndexedDB,
  fetchProductsFromAPI,
} from '@/components/account/seller/sales-point/productFetchManagement';

/*
  The product list the till on this device sells from (kept here so it can sell offline). It is
  refreshed from the server once a day (or when the till asks), so a price changed today may not be
  on it yet. Shows when it was last refreshed, its prices, and (online, signed in) how it compares
  with the server's prices for its branch now; "Refresh now" brings it up to date.
*/
const when = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'never';
const price = (value, symbol) =>
  value === null || value === undefined
    ? '—'
    : `${symbol || ''}${Number(value).toLocaleString('en', { maximumFractionDigits: 2 })}`;

const TillProducts = () => {
  const [list, setList] = useState(null); // { updatedAt, branch, products }
  const [version, setVersion] = useState(0);
  const [search, setSearch] = useState('');
  const [check, setCheck] = useState(null); // { busy, error, server: Map }
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let live = true;
    fetchProductsDataFromIndexedDB().then((r) => {
      // when it was read: to tell if the list is over a day old
      if (live) setList({ ...(r || { products: [] }), readAt: Date.now() });
    });
    return () => {
      live = false;
    };
  }, [version]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (list?.products || [])
      .filter(
        (p) =>
          !term ||
          String(p.name || '')
            .toLowerCase()
            .includes(term)
      )
      .sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }, [list, search]);

  if (!list) return <Spinner />;
  const symbol = list.products[0]?.currency || '';
  const stale =
    !list.updatedAt ||
    list.readAt - new Date(list.updatedAt).getTime() > 24 * 60 * 60 * 1000;

  const compare = async () => {
    if (!list.branch) {
      setCheck({
        error:
          'This list does not say which branch it is for. Refresh it once from the till.',
      });
      return;
    }
    setCheck({ busy: true });
    const r = await getProductsByBranchIdService(list.branch);
    if (r?.error || !Array.isArray(r?.data)) {
      setCheck({
        error:
          r?.error ||
          'Could not reach the server. Connect and sign in to compare.',
      });
      return;
    }
    setCheck({ server: new Map(r.data.map((p) => [String(p._id), p])) });
  };
  const refresh = async () => {
    if (!list.branch) {
      setMessage({
        error: true,
        text: 'Refresh it from the till: this list does not say its branch.',
      });
      return;
    }
    setRefreshing(true);
    setMessage(null);
    try {
      await fetchProductsFromAPI(list.branch);
      setMessage({
        error: false,
        text: 'The till’s product list is up to date.',
      });
      setCheck(null);
      setVersion((v) => v + 1);
    } catch (error) {
      setMessage({
        error: true,
        text: error?.message || 'Could not refresh it. Check the connection.',
      });
    }
    setRefreshing(false);
  };

  const server = check?.server || null;
  const differs = server
    ? list.products.filter((p) => {
        const s = server.get(String(p._id));
        return s && Number(s.price) !== Number(p.price);
      }).length
    : 0;
  const added = server
    ? [...server.values()].filter(
        (s) => !list.products.some((p) => String(p._id) === String(s._id))
      )
    : [];
  const removed = server
    ? list.products.filter((p) => !server.has(String(p._id))).length
    : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text-black">
            Products on this device: {list.products.length}
          </h2>
          <p
            className={`text-sm ${stale ? 'text-amber-800' : 'text-text-gray'}`}
          >
            Last refreshed from the server: {when(list.updatedAt)}.
            {stale
              ? ' Over a day ago: prices changed since may not be on the till.'
              : ' The till refreshes it once a day.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={compare}
            disabled={check?.busy}
            className="h-9 px-3 rounded-md border border-gray-border text-sm flex items-center gap-2 disabled:opacity-50"
          >
            <FaExchangeAlt />{' '}
            {check?.busy ? 'Comparing…' : 'Compare with the server'}
          </button>
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="h-9 px-3 rounded-md bg-brand-green text-white text-sm flex items-center gap-2 disabled:opacity-50"
          >
            <FaSyncAlt /> {refreshing ? 'Refreshing…' : 'Refresh now'}
          </button>
        </div>
      </div>
      {message && (
        <p
          role="status"
          className={`text-sm ${message.error ? 'text-error' : 'text-green-700'}`}
        >
          {message.text}
        </p>
      )}
      {check?.error && <p className="text-sm text-error">{check.error}</p>}
      {server &&
        (differs || added.length || removed ? (
          <p className="text-sm rounded-md bg-amber-50 text-amber-900 px-3 py-2">
            Not up to date: {differs} price{differs === 1 ? '' : 's'} differ
            {added.length
              ? `, ${added.length} product${added.length === 1 ? '' : 's'} missing here`
              : ''}
            {removed ? `, ${removed} no longer sold` : ''}. Refresh now to bring
            the till up to date.
          </p>
        ) : (
          <p className="text-sm rounded-md bg-green-50 text-green-800 px-3 py-2 flex items-center gap-2">
            <FaCheckCircle /> Every price matches the server.
          </p>
        ))}

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Find a product"
        aria-label="Find a product"
        className="h-9 w-56 rounded-md border border-gray-border px-2 text-sm"
      />
      <ResponsiveTable
        align="left"
        rows={rows}
        getRowKey={(p) => p._id}
        maxHeightClass="md:max-h-[60vh]"
        emptyMessage={
          list.products.length
            ? 'No products match.'
            : 'No product list on this device yet: open the till once while online.'
        }
        columns={[
          {
            key: 'name',
            header: 'Product',
            mobile: 'title',
            cell: (p) => <span className="font-medium">{p.name}</span>,
          },
          {
            key: 'category',
            header: 'Category',
            mobile: 'subtitle',
            cell: (p) => p.category || '—',
          },
          {
            key: 'price',
            header: 'Price on the till',
            align: 'right',
            mobile: 'badge',
            cell: (p) => (
              <span className="whitespace-nowrap">
                {price(p.price, symbol)}
              </span>
            ),
          },
          ...(server
            ? [
                {
                  key: 'server',
                  header: 'Price now (server)',
                  align: 'right',
                  mobile: 'field',
                  cell: (p) => {
                    const s = server.get(String(p._id));
                    if (!s)
                      return (
                        <span className="text-text-gray">No longer sold</span>
                      );
                    const same = Number(s.price) === Number(p.price);
                    return (
                      <span
                        className={`whitespace-nowrap ${same ? 'text-green-700' : 'text-red-700 font-semibold'}`}
                      >
                        {price(s.price, symbol)}
                        {same ? '' : ' · differs'}
                      </span>
                    );
                  },
                },
              ]
            : []),
          {
            key: 'available',
            header: 'Available',
            mobile: 'field',
            cell: (p) => p.availabilityStatus || '—',
          },
        ]}
      />
    </div>
  );
};

export default TillProducts;
