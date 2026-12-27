import React from 'react';
import Image from 'next/image';
import { FaCheckCircle, FaExclamationCircle, FaTimes } from 'react-icons/fa';
import Modal from '@/components/account/admin/ui/Modal';
import {
  chargedPrice,
  componentLines,
  moneyFormatter,
  productIssues,
  validBands,
  validTaxBands,
} from './productChecks';

/*
  A product as the sales point will show it: picture, name, the price in each price band and, in
  each tax band, what the till charges with tax (or the net left after tax, when prices include
  tax: company.pricesIncludeTax), and the choices with their extra charges.
  Used live beside the card being edited, and in the review before creating / saving.
*/
export const ProductPreview = ({
  product,
  bands,
  taxBands,
  materials,
  companyDetails,
  compact = false,
}) => {
  const money = React.useMemo(
    () => moneyFormatter(companyDetails),
    [companyDetails]
  );
  const priceBands = validBands(bands);
  const taxList = validTaxBands(taxBands);
  // prices are what the customer pays (company.pricesIncludeTax), or before tax
  const includesTax = companyDetails?.pricesIncludeTax !== false;
  const lines = componentLines(product, materials, money, priceBands[0]);
  const prices = priceBands.map((band) => ({
    band,
    price: Number(product?.pricing?.find((p) => p.band === band)?.price) || 0,
  }));
  const priced = prices.filter((p) => p.price > 0);

  return (
    <div className="flex flex-col gap-3 text-text-black">
      <div className="flex items-center gap-3">
        <span
          className={`${compact ? 'h-14 w-14' : 'h-20 w-20'} rounded-xl bg-gray-shadow10 overflow-hidden flex items-center justify-center shrink-0`}
        >
          {product?.image?.url ? (
            <Image
              src={product.image.url}
              alt=""
              width={80}
              height={80}
              className="h-full w-full object-cover"
              unoptimized
            />
          ) : (
            <Image
              src="/assets/shopping-bag.png"
              alt=""
              width={28}
              height={28}
            />
          )}
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-base leading-tight break-words">
            {product?.name || 'Unnamed product'}
          </p>
          <p className="text-xs text-text-gray">
            {product?.category || 'No category'}
            {product?.barcode && ` · Barcode ${product.barcode}`}
            {product?.madeToOrder &&
              ` · Made to order, ${product.prepMinutes || '?'} min`}
          </p>
          {product?.description && !compact && (
            <p className="text-sm text-text-gray leading-snug mt-1 line-clamp-3">
              {product.description}
            </p>
          )}
        </div>
      </div>

      {/* price, then with tax per tax band */}
      <div className="rounded-lg border border-gray-border overflow-x-auto">
        <table className="w-full text-sm whitespace-nowrap">
          <thead className="bg-gray-shadow10 text-xs text-text-gray">
            <tr>
              <th className="text-left font-medium px-3 py-1.5">Price band</th>
              <th className="text-right font-medium px-3 py-1.5">
                {includesTax ? 'Customer pays' : 'Price before tax'}
              </th>
              {taxList.map((tb) => (
                <th key={tb._id} className="text-right font-medium px-3 py-1.5">
                  {includesTax ? 'Net' : 'With tax'} · {tb.name}
                  {Number(tb.rate) > 0 ? ` (VAT ${tb.rate}%)` : ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {prices.map((p) => (
              <tr key={p.band} className="border-t border-gray-border">
                <td className="px-3 py-1.5">{p.band}</td>
                <td
                  className={`px-3 py-1.5 text-right ${p.price > 0 ? 'font-semibold' : 'text-error'}`}
                >
                  {p.price > 0 ? money(p.price) : 'not set'}
                </td>
                {taxList.map((tb) => {
                  const tax = product?.productTax?.find(
                    (t) => t.taxBand === tb._id
                  );
                  const c = chargedPrice(p.price, tax, tb, includesTax);
                  return (
                    <td
                      key={tb._id}
                      className="px-3 py-1.5 text-right"
                      title={
                        c.exempt
                          ? 'Exempt from tax'
                          : `${money(c.productTax)} product tax + ${money(c.vat)} VAT`
                      }
                    >
                      {p.price > 0 ? (
                        <>
                          {money(includesTax ? c.net : c.total)}
                          {c.exempt && (
                            <span className="block text-[11px] text-text-gray">
                              exempt
                            </span>
                          )}
                        </>
                      ) : (
                        '-'
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            {prices.length === 0 && (
              <tr>
                <td
                  className="px-3 py-2 text-text-gray"
                  colSpan={2 + taxList.length}
                >
                  No price bands yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {taxList.length > 0 && priced.length > 0 && !compact && (
        <p className="text-[11px] text-text-gray leading-snug -mt-2">
          {includesTax
            ? "Net: what is left of the price after this product's own tax and the tax band's VAT. The customer pays the same price in every tax band."
            : "With tax: the price plus this product's own tax and the tax band's VAT, before any discount."}{' '}
          Each branch charges its own tax band.
        </p>
      )}

      {/* choices */}
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold text-text-gray uppercase tracking-wide">
          Made of
        </p>
        {lines.length ? (
          <ul className="flex flex-col gap-1">
            {lines.map((l, i) => (
              <li key={i} className="text-sm leading-snug">
                {l.title && <span className="font-medium">{l.title}: </span>}
                {l.text}
                {l.optional && (
                  <span className="ml-1 text-xs text-brand-blue">
                    (customer can leave out)
                  </span>
                )}
                {l.choices > 1 && (
                  <span className="ml-1 text-xs text-text-gray">
                    (customer picks one)
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-gray">No components yet.</p>
        )}
      </div>
    </div>
  );
};

/*
  Full-screen review before creating or saving: every product as the till will show it, what must
  be fixed first (with a link to it), and the confirm button (disabled until nothing blocks).
  extraIssues(index) -> [{ section, label, blocking }] (e.g. duplicate names in the batch)
*/
const ProductReview = ({
  products,
  bands,
  taxBands,
  materials,
  companyDetails,
  extraIssues = () => [],
  confirmText,
  busyText,
  busy = false,
  error,
  onConfirm,
  onClose,
  onFix, // (index, section)
}) => {
  const ctx = { bands, taxBands, materials };
  const all = products.map((p, i) => [
    ...extraIssues(i),
    ...productIssues(p, ctx),
  ]);
  const toFix = all.reduce(
    (n, list) => n + list.filter((x) => x.blocking).length,
    0
  );

  return (
    <Modal
      size="lg"
      label="Review"
      onClose={busy ? undefined : onClose}
      panelClass="sm:w-[48rem] text-text-black"
    >
      <div className="sticky top-0 z-10 bg-white border-b border-gray-border px-4 py-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold leading-tight">Review</h2>
          <p className="text-sm text-text-gray leading-snug">
            {products.length > 1
              ? `${products.length} products`
              : 'This product'}
            , as the sales point will show
            {products.length > 1 ? ' them' : ' it'}.
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          disabled={busy}
          className="p-2 -mr-2 text-text-gray hover:text-text-black"
        >
          <FaTimes />
        </button>
      </div>

      <div className="px-4 py-4 flex flex-col gap-4">
        {products.map((product, index) => {
          const issues = all[index];
          const blocking = issues.filter((x) => x.blocking);
          return (
            <article
              key={index}
              className={`rounded-xl border p-4 flex flex-col gap-3 ${blocking.length ? 'border-error' : 'border-gray-border'}`}
            >
              <ProductPreview
                product={product}
                bands={bands}
                taxBands={taxBands}
                materials={materials}
                companyDetails={companyDetails}
              />
              {issues.length > 0 ? (
                <ul className="flex flex-col gap-1 border-t border-gray-border pt-2">
                  {issues.map((x) => (
                    <li
                      key={x.label}
                      className={`flex items-center justify-between gap-2 text-sm ${x.blocking ? 'text-error' : 'text-text-gray'}`}
                    >
                      <span className="flex items-center gap-1">
                        <FaExclamationCircle className="shrink-0" /> {x.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => onFix(index, x.section)}
                        className="text-brand-blue hover:underline shrink-0"
                      >
                        {x.blocking ? 'Fix' : 'Change'}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-1 text-sm text-green-700 border-t border-gray-border pt-2">
                  <FaCheckCircle /> Ready
                </p>
              )}
            </article>
          );
        })}
      </div>

      <div className="sticky bottom-0 bg-white border-t border-gray-border px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex flex-col gap-2">
        {error && <p className="text-sm text-error">{error}</p>}
        <div className="flex items-center justify-between gap-3">
          <span
            className={`text-sm ${toFix ? 'text-error' : 'text-text-gray'}`}
          >
            {toFix
              ? `${toFix} thing${toFix === 1 ? '' : 's'} to fix first`
              : 'Everything is ready'}
          </span>
          <span className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="h-11 px-4 rounded-lg border border-gray-border text-text-gray hover:bg-gray-shadow10"
            >
              Back
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy || toFix > 0}
              className="h-11 px-5 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy ? busyText : confirmText}
            </button>
          </span>
        </div>
      </div>
    </Modal>
  );
};

export default ProductReview;
