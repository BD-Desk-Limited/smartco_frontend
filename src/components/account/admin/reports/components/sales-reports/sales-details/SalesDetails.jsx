import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FaChevronDown, FaChevronUp, FaListAlt } from 'react-icons/fa';
import Spinner from '@/components/account/common/Spinner';
import ErrorInterface from '@/components/account/common/errorInterface';
import { fetchSalesDetailsReportService } from '@/services/reportServices';
import KpiCard from '../../commons/KpiCard';
import { formatCount, formatMoney, rangeLabel } from '../../../reportFormat';

/*
  "Sales Details" tab: each product sold, with the choices made at the till added up, grouped by
  the product's components (e.g. Protein: beef 75%, chicken 25%; Extras: cheese 50%, none 50%).
  A component with one fixed choice is not shown (it is always the same). Revenue is the till's
  line value without tax, as Sales by Product. Each product opens to show its choices; the export
  has every choice of every product. Gives the page its branch list, insight and export.
*/
const OPEN_FIRST = 3; // the best sellers start open

const ShareBar = ({ share }) => (
  <span className="inline-block w-24 h-2 rounded-full bg-gray-shadow10 overflow-hidden align-middle">
    <span
      className="block h-full bg-brand-green"
      style={{ width: `${Math.min(share, 100)}%` }}
    />
  </span>
);

// also the till's offline Sales Details (Unsynced data)
export const ProductCard = ({ p, money, open, onToggle }) => (
  <li className="rounded-xl border border-gray-border bg-white">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="w-full flex flex-wrap items-center justify-between gap-2 p-3 text-left"
    >
      <span className="min-w-0">
        <span className="font-semibold uppercase">{p.product.name}</span>
        <span className="block text-xs text-text-gray">
          {p.product.category || 'Uncategorised'} · {formatCount(p.sales)} sale
          {p.sales === 1 ? '' : 's'}
        </span>
      </span>
      <span className="flex items-center gap-3">
        <span className="text-right">
          <span className="block font-semibold">{money(p.revenue)}</span>
          <span className="block text-xs text-text-gray">
            {formatCount(p.units)} sold
          </span>
        </span>
        {open ? <FaChevronUp /> : <FaChevronDown />}
      </span>
    </button>
    {open && (
      <div className="border-t border-gray-border p-3 flex flex-col gap-3 text-sm">
        {p.groups.length === 0 && (
          <p className="text-text-gray">
            No choices: it is always made the same way.
          </p>
        )}
        {p.groups.map((g) => (
          <section key={g.name} className="flex flex-col gap-1">
            <h4 className="font-semibold">
              {g.name}
              {g.optional && (
                <span className="font-normal text-text-gray"> · optional</span>
              )}
            </h4>
            <table className="w-full max-w-xl">
              <tbody>
                {g.choices.map((c) => (
                  <tr
                    key={c.material._id}
                    className="border-b border-gray-shadow10 last:border-0"
                  >
                    <td className="py-1 pr-3 uppercase">{c.material.name}</td>
                    <td className="py-1 pr-3 text-right whitespace-nowrap">
                      {formatCount(c.units)}
                    </td>
                    <td className="py-1 pr-3 whitespace-nowrap">
                      <ShareBar share={c.share} />{' '}
                      <span className="text-xs text-text-gray">{c.share}%</span>
                    </td>
                    <td className="py-1 text-right whitespace-nowrap text-xs text-text-gray">
                      {c.extra ? `+${money(c.extra)}` : ''}
                    </td>
                  </tr>
                ))}
                {g.optional && g.name !== 'Other choices' && (
                  <tr>
                    <td className="py-1 pr-3 text-text-gray">None chosen</td>
                    <td className="py-1 pr-3 text-right text-text-gray">
                      {formatCount(g.none)}
                    </td>
                    <td className="py-1 pr-3 whitespace-nowrap text-xs text-text-gray">
                      {p.units ? Math.round((g.none / p.units) * 1000) / 10 : 0}
                      %
                    </td>
                    <td />
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    )}
  </li>
);

const SalesDetails = ({ filters, onLoaded }) => {
  const { from, to, branchIds, exclude = null } = filters;
  const requestKey = JSON.stringify({ from, to, branchIds, exclude });
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState(null);
  const [result, setResult] = useState({ key: null, error: null });
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [opened, setOpened] = useState({}); // product id -> open (default: the first few)
  const loading = result.key !== `${requestKey}${attempt}`;
  const error = loading ? null : result.error;

  useEffect(() => {
    let current = true;
    const key = `${requestKey}${attempt}`;
    fetchSalesDetailsReportService(JSON.parse(requestKey)).then((response) => {
      if (!current) return;
      if (response.data) setData(response.data);
      setResult({ key, error: response.error || null });
    });
    return () => {
      current = false;
    };
  }, [requestKey, attempt]);

  const money = useCallback(
    (value) => formatMoney(value, data?.currency),
    [data?.currency]
  );
  const categories = useMemo(
    () =>
      [
        ...new Set(
          (data?.products || []).map((p) => p.product.category).filter(Boolean)
        ),
      ].sort(),
    [data]
  );
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.products || []).filter(
      (p) =>
        (!term || p.product.name.toLowerCase().includes(term)) &&
        (!category || p.product.category === category)
    );
  }, [data, search, category]);

  useEffect(() => {
    if (!data) return;
    const t = data.totals;
    // the clearest pattern: the most chosen choice of the best seller with choices
    const top = data.products.find((p) =>
      p.groups.some((g) => g.choices.some((c) => c.units))
    );
    const topGroup = top?.groups.find((g) => g.choices.some((c) => c.units));
    const topChoice = topGroup?.choices[0];
    const insight = t.products
      ? `Between ${rangeLabel(from, to)}, ${formatCount(t.units)} units of ${t.products} product${t.products === 1 ? '' : 's'} were sold for ${money(t.revenue)}.${
          topChoice
            ? ` ${top.product.name.toUpperCase()}: ${topGroup.name.toLowerCase()} was ${topChoice.material.name.toUpperCase()} on ${topChoice.share}% of them.`
            : ''
        }`
      : '';
    const rows = [];
    for (const p of data.products) {
      rows.push({
        Product: p.product.name.toUpperCase(),
        Category: p.product.category,
        Component: '',
        Choice: '(all)',
        Units: p.units,
        'Share %': 100,
        'Extra charges': '',
        Revenue: p.revenue,
      });
      for (const g of p.groups) {
        for (const c of g.choices) {
          rows.push({
            Product: p.product.name.toUpperCase(),
            Category: p.product.category,
            Component: g.name,
            Choice: c.material.name.toUpperCase(),
            Units: c.units,
            'Share %': c.share,
            'Extra charges': c.extra,
            Revenue: '',
          });
        }
        if (g.optional && g.name !== 'Other choices') {
          rows.push({
            Product: p.product.name.toUpperCase(),
            Category: p.product.category,
            Component: g.name,
            Choice: 'None chosen',
            Units: g.none,
            'Share %': p.units ? Math.round((g.none / p.units) * 1000) / 10 : 0,
            'Extra charges': '',
            Revenue: '',
          });
        }
      }
    }
    onLoaded({
      branches: data.filters.branches,
      insight,
      export: rows.length
        ? {
            title: 'Sales Details',
            fileName: `sales-details_${from}_${to}`,
            metadata: {
              Report: 'Sales Details: the choices made under each product',
              Period: rangeLabel(from, to),
              Revenue:
                "the till's line value without tax (price + the options' extra charges)",
              Generated: new Date().toLocaleString(),
            },
            data: rows,
            totals: {
              Product: 'Total',
              Category: '',
              Component: '',
              Choice: '',
              Units: data.totals.units,
              'Share %': '',
              'Extra charges': '',
              Revenue: data.totals.revenue,
            },
          }
        : null,
    });
  }, [data, from, to, money, onLoaded]);

  if (error && !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-10">
        <ErrorInterface error={error} />
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="text-brand-blue text-sm hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }
  if (!data) return <Spinner />;
  const t = data.totals;
  const isOpen = (p, i) => opened[p.product._id] ?? i < OPEN_FIRST;

  return (
    <div className="flex flex-col gap-3 p-2 md:p-4">
      <section className="flex flex-wrap justify-center gap-3">
        <KpiCard
          title="Products sold"
          value={formatCount(t.products)}
          subText={`${formatCount(t.units)} units`}
          color="bg-brand-blue"
        />
        <KpiCard
          title="Revenue"
          value={money(t.revenue)}
          subText="line value without tax"
          color="bg-brand-green"
        />
        <KpiCard
          title="Sales"
          value={formatCount(t.sales)}
          subText="in the period"
          color="bg-amber-600"
        />
      </section>

      <section className="bg-white rounded-xl p-3 md:p-5 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-black flex items-center gap-2">
              <FaListAlt className="text-brand-blue" /> Sales Details
            </h2>
            <p className="text-xs text-text-gray">
              Each product, with the choices made at the till added up. Open a
              product to see them.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {categories.length > 1 && (
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Category"
                className="h-9 rounded-md border border-gray-border px-2 text-sm"
              >
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a product"
              aria-label="Find a product"
              className="h-9 w-48 rounded-md border border-gray-border px-2 text-sm"
            />
          </div>
        </div>
        <div className={loading ? 'opacity-60 pointer-events-none' : ''}>
          {shown.length === 0 ? (
            <p className="py-10 text-center text-sm text-text-gray">
              {search || category
                ? 'No products match.'
                : 'Nothing sold in this period.'}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {shown.map((p, i) => (
                <ProductCard
                  key={p.product._id}
                  p={p}
                  money={money}
                  open={isOpen(p, i)}
                  onToggle={() =>
                    setOpened((o) => ({ ...o, [p.product._id]: !isOpen(p, i) }))
                  }
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};

export default SalesDetails;
