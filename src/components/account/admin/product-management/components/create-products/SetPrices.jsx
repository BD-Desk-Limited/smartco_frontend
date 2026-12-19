import React from 'react';
import { FaTimes } from 'react-icons/fa';
import ErrorInterface from '@/components/account/common/errorInterface';
import Modal from '@/components/account/admin/ui/Modal';
import { getPriceCheckService } from '@/services/productsServices';
import { ISOStringToLocalTime } from '@/utilities/formatTime';
import { branchFigures, materialIdsOf } from '../product-editor/margins';
import { materialName, moneyFormatter } from '../product-editor/productChecks';

/*
  Price and tax of one product, on one screen (full screen on phones, a panel from sm up):
    Prices  one price per price band, each from a date (today by default);
    Tax     the product's own tax in each tax band (a % and/or a fixed amount, from a date),
            or exempt from tax in a band or in all of them.
    At each branch   what the customer pays, the tax in it, the net price, the cost of the
            materials (latest real cost at that branch) and the margin; a scheduled VAT change
            shows what it will do (product-editor/margins.jsx).
  With company.pricesIncludeTax (the default) the price typed is the shelf price: the customer pays
  it, and a tax change moves the margin, not the price. Otherwise it is the price before tax.
  Done checks that every band has a price above 0 and every tax band is set (0 is fine).
  Data shape (unchanged): product.pricing = [{ band, price, effectiveDate }],
    product.productTax = [{ taxBand, taxPercentage, additionalTaxAmount, isTaxExcluded, effectiveDate }]
*/

const todayKey = () => new Date().toISOString().split('T')[0];

// a stored date as 'YYYY-MM-DD', never before today
const dateValue = (stored, today) => {
  if (!stored) return today;
  const d = new Date(stored);
  if (Number.isNaN(d.getTime())) return today;
  const key = d.toISOString().split('T')[0];
  return key < today ? today : key;
};

const numberOrBlank = (value) =>
  value === ''
    ? ''
    : Number.isNaN(parseFloat(value))
      ? 0
      : Math.max(0, parseFloat(value));

const blankTax = (taxBand, today) => ({
  taxBand,
  taxPercentage: 0,
  additionalTaxAmount: 0,
  isTaxExcluded: false,
  effectiveDate: today,
});

const SetPrices = ({
  products,
  setProducts,
  productIndex,
  bands,
  taxBands,
  bandsError,
  setBandsError,
  closePriceDropdown,
  companyDetails,
  materials,
}) => {
  const today = todayKey();
  const pricesRef = React.useRef(null);
  const taxRef = React.useRef(null);
  const product = products[productIndex] || {};
  const symbol = companyDetails?.currency?.symbol || '';
  const validBands = (bands || []).filter((b) => b !== null);
  const validTaxBands = (taxBands || []).filter((t) => t !== null);
  const error = bandsError?.[productIndex];
  const includesTax = companyDetails?.pricesIncludeTax !== false;

  // every tax band gets an entry, so nothing is left unset by accident
  React.useEffect(() => {
    if (!validTaxBands.length) return;
    setProducts((prev) => {
      const p = prev[productIndex];
      if (!p) return prev;
      const missing = validTaxBands.filter(
        (tb) => !p.productTax?.some((t) => t.taxBand === tb._id)
      );
      if (!missing.length) return prev;
      const updated = JSON.parse(JSON.stringify(prev));
      const target = updated[productIndex];
      target.productTax = [
        ...(target.productTax || []),
        ...missing.map((tb) => blankTax(tb._id, today)),
      ];
      return updated;
    });
    // the bands come from the page; re-run when they change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taxBands, productIndex]);

  const update = (change) =>
    setProducts((prev) => {
      const updated = JSON.parse(JSON.stringify(prev));
      change(updated[productIndex]);
      return updated;
    });

  const clearError = () =>
    setBandsError((prev) => ({ ...prev, [productIndex]: '' }));

  const priceOf = (band) => product.pricing?.find((p) => p.band === band);
  const taxOf = (taxBandId) =>
    product.productTax?.find((t) => t.taxBand === taxBandId);

  const setPrice = (band, field, value) =>
    update((p) => {
      p.pricing = p.pricing || [];
      let entry = p.pricing.find((x) => x.band === band);
      if (!entry) {
        entry = { band, price: 0, effectiveDate: today };
        p.pricing.push(entry);
      }
      entry[field] =
        field === 'price'
          ? numberOrBlank(value)
          : value < today
            ? today
            : value;
    });

  const setTax = (taxBandId, field, value) =>
    update((p) => {
      p.productTax = p.productTax || [];
      let entry = p.productTax.find((t) => t.taxBand === taxBandId);
      if (!entry) {
        entry = blankTax(taxBandId, today);
        p.productTax.push(entry);
      }
      if (field === 'isTaxExcluded') {
        entry.isTaxExcluded = value;
        if (value) {
          entry.taxPercentage = 0;
          entry.additionalTaxAmount = 0;
        }
      } else if (field === 'effectiveDate') {
        entry.effectiveDate = value < today ? today : value;
      } else {
        const n = numberOrBlank(value);
        entry[field] =
          field === 'taxPercentage' && n !== '' ? Math.min(n, 100) : n;
      }
      if (entry.isTaxExcluded === undefined) entry.isTaxExcluded = false;
    });

  const allExempt =
    validTaxBands.length > 0 &&
    validTaxBands.every((tb) => taxOf(tb._id)?.isTaxExcluded);
  const setAllExempt = (value) =>
    update((p) => {
      p.productTax = p.productTax || [];
      validTaxBands.forEach((tb) => {
        let entry = p.productTax.find((t) => t.taxBand === tb._id);
        if (!entry) {
          entry = blankTax(tb._id, today);
          p.productTax.push(entry);
        }
        entry.isTaxExcluded = value;
        if (value) {
          entry.taxPercentage = 0;
          entry.additionalTaxAmount = 0;
        }
      });
    });

  const fail = (message, ref) => {
    setBandsError((prev) => ({ ...prev, [productIndex]: message }));
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDone = () => {
    clearError();
    const missingPrice = validBands.filter(
      (band) => !(Number(priceOf(band)?.price) > 0)
    );
    if (missingPrice.length) {
      return fail(
        `Set a price above 0 for: ${missingPrice.join(', ')}.`,
        pricesRef
      );
    }
    const set = (v) => v !== undefined && v !== null && v !== '';
    const unsetTax = validTaxBands.filter((tb) => {
      const t = taxOf(tb._id);
      if (!t) return true;
      if (t.isTaxExcluded) return false;
      return !set(t.taxPercentage) || !set(t.additionalTaxAmount);
    });
    if (unsetTax.length) {
      return fail(
        `Fill in the tax for: ${unsetTax.map((t) => t.name).join(', ')} (0 is fine), or mark it exempt.`,
        taxRef
      );
    }
    closePriceDropdown();
  };

  const inputClass =
    'h-10 w-full rounded-md border border-gray-border px-3 text-text-black bg-white';

  return (
    <Modal
      size="lg"
      label="Price and tax"
      onClose={closePriceDropdown}
      panelClass="sm:w-[40rem] text-text-black"
    >
      <div className="sticky top-0 z-10 bg-white border-b border-gray-border px-4 py-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold leading-tight">Price and tax</h2>
          <p className="text-sm text-text-gray leading-snug truncate">
            {product.name ? `For "${product.name}"` : 'For this product'}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={closePriceDropdown}
          className="p-2 -mr-2 text-text-gray hover:text-text-black"
        >
          <FaTimes />
        </button>
      </div>

      <div className="px-4 py-4 flex flex-col gap-6">
        {error && <ErrorInterface error={error} />}

        {/* prices */}
        <section ref={pricesRef} className="flex flex-col gap-3 scroll-mt-20">
          <div>
            <h3 className="font-semibold">Prices</h3>
            <p className="text-sm text-text-gray leading-snug">
              {includesTax
                ? 'What the customer pays in each price band, tax included. The tax comes out of it at the till, so a tax change moves your margin, not the price.'
                : 'Your price before tax in each price band. The till adds the tax on top.'}
            </p>
          </div>
          {validBands.length === 0 && (
            <p className="text-sm text-text-gray">No price bands yet.</p>
          )}
          <ul className="flex flex-col gap-2">
            {validBands.map((band) => {
              const entry = priceOf(band);
              const missing = error && !(Number(entry?.price) > 0);
              return (
                <li
                  key={band}
                  className={`grid grid-cols-1 sm:grid-cols-[1fr_9rem_10rem] gap-2 sm:items-center rounded-lg border p-3 sm:p-2 ${
                    missing ? 'border-error' : 'border-gray-border'
                  }`}
                >
                  <span className="font-medium break-words">{band}</span>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-text-gray sm:sr-only">
                      {includesTax ? 'Price with tax' : 'Price before tax'}
                    </span>
                    <span className="relative">
                      {symbol && (
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-gray">
                          {symbol}
                        </span>
                      )}
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={entry?.price ?? ''}
                        placeholder="0.00"
                        onChange={(e) =>
                          setPrice(band, 'price', e.target.value)
                        }
                        className={`${inputClass} ${symbol ? 'pl-8' : ''}`}
                      />
                    </span>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-text-gray sm:sr-only">
                      From
                    </span>
                    <input
                      type="date"
                      min={today}
                      value={dateValue(entry?.effectiveDate, today)}
                      onChange={(e) =>
                        setPrice(band, 'effectiveDate', e.target.value)
                      }
                      className={inputClass}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        {/* tax */}
        <section ref={taxRef} className="flex flex-col gap-3 scroll-mt-20">
          <div>
            <h3 className="font-semibold">Tax</h3>
            <p className="text-sm text-text-gray leading-snug">
              Extra tax for this product, on top of each tax band&apos;s own
              rate. Leave it at 0 for none, or mark it exempt to charge no tax
              at all.
            </p>
          </div>
          {validTaxBands.length === 0 ? (
            <p className="text-sm text-text-gray">No tax bands yet.</p>
          ) : (
            <>
              <label className="flex items-center justify-between gap-3 rounded-lg bg-blue-shadow10 px-3 py-3 cursor-pointer">
                <span className="text-sm font-medium">
                  Exempt from tax in every tax band
                </span>
                <input
                  type="checkbox"
                  checked={allExempt}
                  onChange={(e) => setAllExempt(e.target.checked)}
                  className="h-5 w-5 accent-brand-blue shrink-0"
                />
              </label>
              <ul className="flex flex-col gap-2">
                {validTaxBands.map((tb) => {
                  const t = taxOf(tb._id) || {};
                  return (
                    <li
                      key={tb._id}
                      className="rounded-lg border border-gray-border p-3 flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-medium break-words">
                          {tb.name}
                        </span>
                        <label className="flex items-center gap-2 text-sm cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={t.isTaxExcluded ?? false}
                            onChange={(e) =>
                              setTax(tb._id, 'isTaxExcluded', e.target.checked)
                            }
                            className="h-5 w-5 accent-brand-blue"
                          />
                          Exempt
                        </label>
                      </div>
                      {t.isTaxExcluded ? (
                        <p className="text-sm text-text-gray">
                          No tax is charged on this product in {tb.name}.
                        </p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          <label className="flex flex-col gap-1 text-xs text-text-gray">
                            Extra tax (%)
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              max={100}
                              value={t.taxPercentage ?? ''}
                              placeholder="0"
                              onChange={(e) =>
                                setTax(tb._id, 'taxPercentage', e.target.value)
                              }
                              className={inputClass}
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-xs text-text-gray">
                            Fixed amount{symbol ? ` (${symbol})` : ''}
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              value={t.additionalTaxAmount ?? ''}
                              placeholder="0"
                              onChange={(e) =>
                                setTax(
                                  tb._id,
                                  'additionalTaxAmount',
                                  e.target.value
                                )
                              }
                              className={inputClass}
                            />
                          </label>
                          <label className="col-span-2 sm:col-span-1 flex flex-col gap-1 text-xs text-text-gray">
                            From
                            <input
                              type="date"
                              min={today}
                              value={dateValue(t.effectiveDate, today)}
                              onChange={(e) =>
                                setTax(tb._id, 'effectiveDate', e.target.value)
                              }
                              className={inputClass}
                            />
                          </label>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>

        <BranchMargins
          product={product}
          materials={materials}
          companyDetails={companyDetails}
        />
      </div>

      <div className="sticky bottom-0 bg-white border-t border-gray-border px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex justify-end gap-3">
        <button
          type="button"
          onClick={closePriceDropdown}
          className="h-11 px-5 rounded-lg border border-gray-border text-text-gray hover:bg-gray-shadow10"
        >
          Close
        </button>
        <button
          type="button"
          onClick={handleDone}
          className="h-11 px-6 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1"
        >
          Done
        </button>
      </div>
    </Modal>
  );
};

export default SetPrices;

/*
  At each branch: what the customer pays, the tax in it, the net price, the materials' cost and the
  margin, worked out as the price and tax are typed. The costs and taxes come from the server once,
  and again when the product's materials change.
*/
const BranchMargins = ({ product, materials, companyDetails }) => {
  const money = React.useMemo(
    () => moneyFormatter(companyDetails),
    [companyDetails]
  );
  const ids = materialIdsOf(product.components);
  const key = ids.join(',');
  const [state, setState] = React.useState({ key: null });

  React.useEffect(() => {
    let live = true;
    getPriceCheckService(key ? key.split(',') : []).then((res) => {
      if (live) setState({ key, data: res.data, error: res.error });
    });
    return () => {
      live = false;
    };
  }, [key]);

  const loading = state.key !== key;
  const rows = React.useMemo(
    () => (state.data ? branchFigures(product, state.data) : []),
    [product, state.data]
  );
  const missingNames = [...new Set(rows.flatMap((r) => r.missing))].map((id) =>
    materialName(materials, id)
  );
  const pct = (v) => (v === null ? '-' : `${v.toFixed(1)}%`);
  const marginClass = (r) =>
    r.marginPct === null || r.margin < 0
      ? 'text-error'
      : r.marginPct < 20
        ? 'text-amber-600'
        : 'text-green-700';

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h3 className="font-semibold">At each branch</h3>
        <p className="text-sm text-text-gray leading-snug">
          What the customer pays, the tax in it, and what is left after the cost
          of the materials, at each branch&apos;s latest cost.
        </p>
      </div>
      {loading && !state.data ? (
        <p className="text-sm text-text-gray">Getting costs and taxes…</p>
      ) : state.error ? (
        <ErrorInterface error={state.error} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-text-gray">No active branches yet.</p>
      ) : (
        <>
          {/* table from sm up */}
          <div className="hidden sm:block rounded-lg border border-gray-border overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead className="bg-gray-shadow10 text-xs text-text-gray">
                <tr>
                  <th className="text-left font-medium px-3 py-1.5">Branch</th>
                  <th className="text-right font-medium px-3 py-1.5">
                    Customer pays
                  </th>
                  <th className="text-right font-medium px-3 py-1.5">Tax</th>
                  <th className="text-right font-medium px-3 py-1.5">Net</th>
                  <th className="text-right font-medium px-3 py-1.5">Cost</th>
                  <th className="text-right font-medium px-3 py-1.5">Margin</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.branch._id}
                    className="border-t border-gray-border align-top"
                  >
                    <td className="px-3 py-1.5">
                      <span className="font-medium">{r.branch.name}</span>
                      <span className="block text-[11px] text-text-gray">
                        {r.branch.band || 'no price band'} ·{' '}
                        {r.branch.taxBand
                          ? `${r.branch.taxBand.name} (VAT ${r.branch.taxBand.rate}%)`
                          : 'no tax band'}
                      </span>
                      {r.next && (
                        <span className="block text-[11px] text-amber-700 whitespace-normal">
                          From {ISOStringToLocalTime(r.next.effectiveDate)} (VAT{' '}
                          {r.next.rate}%): {includesTaxNote(r, money, pct)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold">
                      {r.price > 0 ? money(r.total) : '-'}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      {r.exempt ? 'exempt' : money(r.productTax + r.vat)}
                    </td>
                    <td className="px-3 py-1.5 text-right">{money(r.net)}</td>
                    <td className="px-3 py-1.5 text-right">
                      {money(r.cost)}
                      {r.missing.length > 0 && ' *'}
                    </td>
                    <td
                      className={`px-3 py-1.5 text-right font-semibold ${marginClass(r)}`}
                    >
                      {money(r.margin)}
                      <span className="block text-[11px] font-normal">
                        {pct(r.marginPct)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* cards on phones */}
          <ul className="sm:hidden flex flex-col gap-2">
            {rows.map((r) => (
              <li
                key={r.branch._id}
                className="rounded-lg border border-gray-border p-3 flex flex-col gap-1 text-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium leading-tight">{r.branch.name}</p>
                    <p className="text-[11px] text-text-gray">
                      {r.branch.band || 'no price band'} ·{' '}
                      {r.branch.taxBand
                        ? `${r.branch.taxBand.name} (VAT ${r.branch.taxBand.rate}%)`
                        : 'no tax band'}
                    </p>
                  </div>
                  <span className="font-semibold whitespace-nowrap">
                    {r.price > 0 ? money(r.total) : '-'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-3 text-xs">
                  <span className="text-text-gray">Tax</span>
                  <span className="text-right">
                    {r.exempt ? 'exempt' : money(r.productTax + r.vat)}
                  </span>
                  <span className="text-text-gray">Net</span>
                  <span className="text-right">{money(r.net)}</span>
                  <span className="text-text-gray">Cost</span>
                  <span className="text-right">
                    {money(r.cost)}
                    {r.missing.length > 0 && ' *'}
                  </span>
                  <span className="text-text-gray">Margin</span>
                  <span
                    className={`text-right font-semibold ${marginClass(r)}`}
                  >
                    {money(r.margin)} · {pct(r.marginPct)}
                  </span>
                </div>
                {r.next && (
                  <p className="text-[11px] text-amber-700">
                    From {ISOStringToLocalTime(r.next.effectiveDate)} (VAT{' '}
                    {r.next.rate}%): {includesTaxNote(r, money, pct)}
                  </p>
                )}
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-0.5 text-xs text-text-gray">
            {rows[0]?.withChoice && (
              <p>
                A choice the customer must make is costed at its first option.
                Optional extras are not in the cost.
              </p>
            )}
            {missingNames.length > 0 && (
              <p>
                * No cost yet at some branches for: {missingNames.join(', ')}.
                It counts as 0 until stock of it comes in there.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
};

// what a scheduled VAT change does: the margin moves when prices include tax, the price otherwise
const includesTaxNote = (r, money, pct) =>
  r.next.total === r.total
    ? `net ${money(r.next.net)}, margin ${money(r.next.margin)} (${pct(r.next.marginPct)})`
    : `customer pays ${money(r.next.total)}`;
