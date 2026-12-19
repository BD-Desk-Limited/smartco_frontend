import React from 'react';
import { FaHistory, FaTimes } from 'react-icons/fa';
import Modal from '@/components/account/admin/ui/Modal';
import { ISOStringToLocalTime } from '@/utilities/formatTime';
import {
  chargedPrice,
  componentLines,
  moneyFormatter,
} from '../product-editor/productChecks';
import { toEditorShape } from './productView';
import ProductPriceHistory from './ProductPriceHistory';

/*
  Two sections of the product details page:
    Price & tax  each price band: its price, then in each tax band what the customer pays, worked
                 out like the till (price + the product's own tax + the tax band's VAT; an exempt
                 product pays the price only). When prices include tax (company.pricesIncludeTax)
                 the price is what the customer pays everywhere, and each tax band shows the net
                 left after the tax. A band opens its price history.
    Components   what the product is made of, the choices and their extra charge per band.
*/
const ProductComponentsPriceAndTaxDetails = ({ productData }) => {
  const [historyBand, setHistoryBand] = React.useState(null);
  const [taxAndPriceHistory, setTaxAndPriceHistory] = React.useState({
    priceHistory: [],
    components: [],
  });

  const { product, bands, taxBands, materials } = React.useMemo(
    () => toEditorShape(productData),
    [productData]
  );
  const currency = productData?.company_id?.currency;
  const includesTax = productData?.company_id?.pricesIncludeTax !== false;
  const money = React.useMemo(() => moneyFormatter({ currency }), [currency]);
  const lines = componentLines(product, materials, money, bands[0]);

  const taxOf = (taxBandId) =>
    product.productTax.find((t) => t.taxBand === taxBandId);
  // "Lagos: VAT 7.5% + this product's 5% + ₦50" / "Export: exempt"
  const taxNote = (tb) => {
    const t = taxOf(tb._id);
    if (t?.isTaxExcluded) return 'this product is exempt';
    const parts = [`VAT ${tb.rate}%`];
    if (t?.taxPercentage > 0) parts.push(`product tax ${t.taxPercentage}%`);
    if (t?.additionalTaxAmount > 0)
      parts.push(`${money(t.additionalTaxAmount)} fixed`);
    return parts.join(' + ');
  };

  return (
    <>
      {/* ---------- price & tax */}
      <section
        id="price"
        className="scroll-mt-28 rounded-xl border border-gray-border bg-white p-4 flex flex-col gap-3"
      >
        <div>
          <h2 className="font-semibold text-text-black">Price &amp; tax</h2>
          <p className="text-sm text-text-gray leading-snug">
            {includesTax
              ? 'Prices include tax: the customer pays the price, before discounts, and the tax comes out of it. Each branch takes the tax of its tax band, so the net differs.'
              : 'What customers pay at the till, before discounts. Each branch adds the tax of its tax band.'}
          </p>
        </div>

        {product.pricing.length === 0 ? (
          <p className="text-sm text-text-gray">
            No prices set for this product.
          </p>
        ) : (
          <>
            {/* table from md up */}
            <div className="hidden md:block rounded-lg border border-gray-border overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-shadow10 text-xs text-text-gray">
                  <tr>
                    <th className="text-left font-medium px-3 py-2">
                      Price band
                    </th>
                    <th className="text-right font-medium px-3 py-2">
                      {includesTax ? 'Customer pays' : 'Price'}
                    </th>
                    {taxBands.map((tb) => (
                      <th
                        key={tb._id}
                        className="text-right font-medium px-3 py-2 whitespace-nowrap"
                      >
                        {includesTax ? 'Net' : 'Customer pays'} · {tb.name}
                      </th>
                    ))}
                    <th className="px-3 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {product.pricing.map((p) => (
                    <tr
                      key={p.band}
                      className="border-t border-gray-border align-top"
                    >
                      <td className="px-3 py-2">
                        <span className="font-medium">{p.band}</span>
                        {p.effectiveDate && (
                          <span className="block text-xs text-text-gray">
                            since {ISOStringToLocalTime(p.effectiveDate)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        {money(p.price)}
                      </td>
                      {taxBands.map((tb) => {
                        const c = chargedPrice(
                          p.price,
                          taxOf(tb._id),
                          tb,
                          includesTax
                        );
                        return (
                          <td
                            key={tb._id}
                            className="px-3 py-2 text-right whitespace-nowrap"
                          >
                            <span className="font-semibold">
                              {money(includesTax ? c.net : c.total)}
                            </span>
                            <span className="block text-xs text-text-gray">
                              {c.exempt
                                ? 'exempt'
                                : [
                                    c.productTax > 0 &&
                                      `${includesTax ? '' : '+'}${money(c.productTax)} product tax`,
                                    `${includesTax ? '' : '+'}${money(c.vat)} VAT`,
                                  ]
                                    .filter(Boolean)
                                    .join(' ')}
                            </span>
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-right">
                        <HistoryButton
                          onClick={() =>
                            setHistoryBand(
                              productData.pricing.find((x) => x.band === p.band)
                            )
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* cards on phones */}
            <ul className="md:hidden flex flex-col gap-2">
              {product.pricing.map((p) => (
                <li
                  key={p.band}
                  className="rounded-lg border border-gray-border p-3 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium leading-tight">{p.band}</p>
                      <p className="text-xs text-text-gray">
                        {includesTax ? 'Customer pays' : 'Price'}{' '}
                        {money(p.price)}
                      </p>
                    </div>
                    <HistoryButton
                      onClick={() =>
                        setHistoryBand(
                          productData.pricing.find((x) => x.band === p.band)
                        )
                      }
                    />
                  </div>
                  {taxBands.map((tb) => {
                    const c = chargedPrice(
                      p.price,
                      taxOf(tb._id),
                      tb,
                      includesTax
                    );
                    return (
                      <div
                        key={tb._id}
                        className="flex items-baseline justify-between gap-2 text-sm"
                      >
                        <span className="text-text-gray">
                          {includesTax ? 'Net' : 'Customer pays'} · {tb.name}
                        </span>
                        <span className="font-semibold whitespace-nowrap">
                          {money(includesTax ? c.net : c.total)}
                        </span>
                      </div>
                    );
                  })}
                </li>
              ))}
            </ul>

            {taxBands.length > 0 && (
              <ul className="flex flex-col gap-0.5 text-xs text-text-gray">
                {taxBands.map((tb) => (
                  <li key={tb._id}>
                    <span className="font-medium text-text-black">
                      {tb.name}:
                    </span>{' '}
                    {taxNote(tb)}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {/* ---------- components */}
      <section
        id="components"
        className="scroll-mt-28 rounded-xl border border-gray-border bg-white p-4 flex flex-col gap-3"
      >
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold text-text-black">Components</h2>
          <span className="text-sm text-text-gray">
            {lines.length} component{lines.length === 1 ? '' : 's'}
          </span>
        </div>
        {lines.length === 0 ? (
          <p className="text-sm text-text-gray">
            No components for this product.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-gray-border">
            {product.components.map((comp, i) => {
              const hasChoices = comp.materialChoices.length > 1;
              return (
                <li
                  key={i}
                  className="py-2 first:pt-0 last:pb-0 flex flex-col gap-1"
                >
                  <p className="text-sm">
                    {lines[i].title && (
                      <span className="font-medium">{lines[i].title}: </span>
                    )}
                    <span className={lines[i].title ? 'text-text-gray' : ''}>
                      {lines[i].text}
                    </span>
                    {comp.isOptional && (
                      <span className="ml-1 text-xs text-brand-blue">
                        (optional)
                      </span>
                    )}
                    {hasChoices && (
                      <span className="ml-1 text-xs text-text-gray">
                        (customer picks one)
                      </span>
                    )}
                  </p>
                  {/* extra charges only where the customer has a choice */}
                  {hasChoices && bands.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="text-xs text-text-gray">
                        <thead>
                          <tr>
                            <th className="text-left font-medium pr-4 py-0.5">
                              Choice
                            </th>
                            {bands.map((b) => (
                              <th
                                key={b}
                                className="text-right font-medium px-2 py-0.5 whitespace-nowrap"
                              >
                                {b}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {comp.materialChoices.map((mc, j) => (
                            <tr key={j}>
                              <td className="pr-4 py-0.5 text-text-black whitespace-nowrap">
                                {materials.find((m) => m._id === mc.material)
                                  ?.name || 'Material'}{' '}
                                · {mc.quantity}
                              </td>
                              {bands.map((b) => {
                                const extra =
                                  mc.additionalPrice.find((ap) => ap.band === b)
                                    ?.price || 0;
                                return (
                                  <td
                                    key={b}
                                    className="text-right px-2 py-0.5 whitespace-nowrap"
                                  >
                                    {extra > 0 ? `+${money(extra)}` : '-'}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* price history of one band */}
      {historyBand && (
        <Modal
          size="lg"
          label="Price history"
          onClose={() => setHistoryBand(null)}
          panelClass="sm:w-[48rem] text-text-black"
        >
          <div className="sticky top-0 z-10 bg-white border-b border-gray-border px-4 py-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              Price history · {historyBand.band}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setHistoryBand(null)}
              className="p-2 -mr-2 text-text-gray"
            >
              <FaTimes />
            </button>
          </div>
          <div className="p-3 sm:p-4">
            <ProductPriceHistory
              band={historyBand}
              setSelectedBand={setHistoryBand}
              taxAndPriceHistory={taxAndPriceHistory}
              setTaxAndPriceHistory={setTaxAndPriceHistory}
              currencySymbol={currency?.symbol || ''}
              productData={productData}
              activeTab="components-and-price"
            />
          </div>
        </Modal>
      )}
    </>
  );
};

const HistoryButton = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-1 text-xs text-brand-blue hover:underline whitespace-nowrap"
  >
    <FaHistory /> History
  </button>
);

export default ProductComponentsPriceAndTaxDetails;
