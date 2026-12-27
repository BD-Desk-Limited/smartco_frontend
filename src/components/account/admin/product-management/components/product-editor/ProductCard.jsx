import React from 'react';
import Image from 'next/image';
import {
  FaCamera,
  FaCheckCircle,
  FaChevronDown,
  FaChevronUp,
  FaExclamationCircle,
  FaPen,
  FaTrash,
} from 'react-icons/fa';
import {
  componentLines,
  MAX_PREP_MINUTES,
  moneyFormatter,
  productIssues,
  validBands,
  validTaxBands,
} from './productChecks';
import BarcodeField from '@/components/account/common/BarcodeField';

/*
  One product, the same on the create and edit pages:
    basics (picture, name, category, description, made to order + preparation time), then a
    one-line summary of the components and
    of the price & tax, each with an Edit button (opens SelectComponents / SetPrices), then a
    checklist of what is still missing.
  Folded (create page, the cards not being worked on): one line with the name and the checklist status.

  onChange(patch | (product) => product)  updates this product
*/
const ProductCard = ({
  product,
  number, // shown on the create page ("Product 2")
  onChange,
  categories = [],
  bands,
  taxBands,
  materials,
  companyDetails,
  open = true,
  onToggle, // folding (create page only)
  onRemove,
  onEditComponents,
  onEditPrice,
  duplicateName = false,
  duplicateBarcode = false, // another product in the batch has this barcode
  showErrors = false, // after a save was tried: missing fields outlined
}) => {
  const fileRef = React.useRef(null);
  const listId = React.useId();
  const money = React.useMemo(
    () => moneyFormatter(companyDetails),
    [companyDetails]
  );
  const ctx = { bands, taxBands, materials };
  const issues = productIssues(product, ctx);
  if (duplicateName) {
    issues.unshift({
      section: 'basics',
      label: 'Another product has this name',
      blocking: true,
    });
  }
  if (duplicateBarcode) {
    issues.unshift({
      section: 'basics',
      label: 'Another product has this barcode',
      blocking: true,
    });
  }
  const blocking = issues.filter((i) => i.blocking);
  const reminders = issues.filter((i) => !i.blocking);
  const priceBands = validBands(bands);
  const lines = componentLines(product, materials, money, priceBands[0]);

  const set = (field) => (e) => onChange({ [field]: e.target.value });
  const missing = (field) => showErrors && !(product[field] || '').trim();
  const fieldClass = (bad) =>
    `w-full h-11 rounded-md border px-3 text-text-black bg-white ${bad ? 'border-error' : 'border-gray-border'}`;

  const pickImage = (e) => {
    const file = e.target.files?.[0];
    if (file) onChange({ image: { file, url: URL.createObjectURL(file) } });
    e.target.value = '';
  };

  const status = blocking.length ? (
    <span className="flex items-center gap-1 text-xs text-error">
      <FaExclamationCircle /> {blocking.length} to fix
    </span>
  ) : (
    <span className="flex items-center gap-1 text-xs text-green-700">
      <FaCheckCircle /> Ready
    </span>
  );

  // ---------- folded
  if (!open) {
    return (
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-3 rounded-xl border border-gray-border bg-white px-3 py-3 text-left hover:border-brand-blue"
      >
        <Thumb image={product.image} size="h-10 w-10" />
        <span className="flex-1 min-w-0">
          <span className="block font-semibold text-text-black truncate">
            {product.name || `Product ${number}`}
          </span>
          <span className="block text-xs text-text-gray truncate">
            {[
              product.category,
              priceBands[0] &&
              product.pricing?.find((p) => p.band === priceBands[0])?.price > 0
                ? money(
                    product.pricing.find((p) => p.band === priceBands[0]).price
                  )
                : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Not filled in yet'}
          </span>
        </span>
        {status}
        <FaChevronDown className="text-text-gray shrink-0" />
      </button>
    );
  }

  // ---------- open
  return (
    <article className="rounded-xl border border-gray-border bg-white shadow-sm text-text-black">
      {(number || onToggle || onRemove) && (
        <header className="flex items-center justify-between gap-2 px-4 py-2 border-b border-gray-border">
          <span className="text-sm font-semibold text-text-gray">
            {number ? `Product ${number}` : 'Product'}
          </span>
          <span className="flex items-center gap-1">
            {status}
            {onRemove && (
              <button
                type="button"
                onClick={onRemove}
                aria-label="Remove this product"
                title="Remove this product"
                className="p-2 text-text-gray hover:text-error"
              >
                <FaTrash />
              </button>
            )}
            {onToggle && (
              <button
                type="button"
                onClick={onToggle}
                aria-label="Fold"
                className="p-2 text-text-gray hover:text-text-black"
              >
                <FaChevronUp />
              </button>
            )}
          </span>
        </header>
      )}

      {/* basics */}
      <section className="p-4 flex flex-col sm:flex-row gap-4">
        <div className="flex sm:flex-col items-center gap-3 sm:w-28 shrink-0">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="relative rounded-xl overflow-hidden group"
            aria-label={product.image ? 'Change picture' : 'Add a picture'}
          >
            <Thumb image={product.image} size="h-20 w-20 sm:h-24 sm:w-24" />
            <span className="absolute inset-x-0 bottom-0 bg-black bg-opacity-50 text-white text-[11px] py-0.5 flex items-center justify-center gap-1">
              <FaCamera /> {product.image ? 'Change' : 'Add'}
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={pickImage}
            className="hidden"
          />
          {product.image && (
            <button
              type="button"
              onClick={() => onChange({ image: null })}
              className="text-xs text-text-gray hover:text-error hover:underline"
            >
              Remove picture
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Name</span>
            <input
              value={product.name || ''}
              onChange={set('name')}
              placeholder="e.g. Chicken Wrap"
              className={fieldClass(missing('name') || duplicateName)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Category</span>
            <input
              value={product.category || ''}
              onChange={set('category')}
              list={listId}
              placeholder="Pick one or type a new one"
              className={fieldClass(missing('category'))}
            />
            <datalist id={listId}>
              {categories.map((c) => (
                <option key={c._id || c.name} value={c.name} />
              ))}
            </datalist>
          </label>
          <div className="sm:col-span-2">
            <BarcodeField
              value={product.barcode || ''}
              onChange={(barcode) => onChange({ barcode })}
              bad={
                duplicateBarcode ||
                issues.some((i) => i.label.startsWith('Barcode'))
              }
              hint={
                duplicateBarcode
                  ? 'Another product in this batch has this barcode.'
                  : issues.find((i) => i.label.startsWith('Barcode'))?.label
              }
            />
          </div>
          <label className="sm:col-span-2 flex flex-col gap-1 text-sm">
            <span className="font-medium">Description</span>
            <textarea
              value={product.description || ''}
              onChange={set('description')}
              rows={2}
              placeholder="What customers should know about it"
              className={`w-full rounded-md border px-3 py-2 text-text-black resize-y ${missing('description') ? 'border-error' : 'border-gray-border'}`}
            />
          </label>
          <MadeToOrder
            product={product}
            onChange={onChange}
            issue={issues.find((i) => i.label.startsWith('Preparation'))}
            showErrors={showErrors}
          />
        </div>
      </section>

      {/* components */}
      <Section
        title="Components"
        onEdit={onEditComponents}
        editLabel={lines.length ? 'Edit' : 'Add'}
        bad={
          showErrors &&
          issues.some((i) => i.blocking && i.section === 'components')
        }
      >
        {lines.length ? (
          <ul className="flex flex-col gap-1">
            {lines.map((l, i) => (
              <li key={i} className="text-sm leading-snug">
                {l.title && <span className="font-medium">{l.title}: </span>}
                <span className="text-text-gray">{l.text}</span>
                {l.optional && (
                  <span className="ml-1 text-xs text-brand-blue">
                    (optional)
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-text-gray">
            What it is made of. None yet.
          </p>
        )}
      </Section>

      {/* price & tax */}
      <Section
        title="Price & tax"
        onEdit={onEditPrice}
        editLabel={
          product.pricing?.some((p) => Number(p.price) > 0) ? 'Edit' : 'Set'
        }
        bad={
          showErrors && issues.some((i) => i.blocking && i.section === 'price')
        }
      >
        <PriceSummary
          product={product}
          bands={priceBands}
          taxBands={validTaxBands(taxBands)}
          money={money}
        />
      </Section>

      {/* checklist */}
      {(blocking.length > 0 || reminders.length > 0) && (
        <ul className="px-4 py-3 border-t border-gray-border flex flex-wrap gap-x-4 gap-y-1">
          {blocking.map((i) => (
            <li
              key={i.label}
              className="flex items-center gap-1 text-xs text-error"
            >
              <FaExclamationCircle /> {i.label}
            </li>
          ))}
          {reminders.map((i) => (
            <li
              key={i.label}
              className="flex items-center gap-1 text-xs text-text-gray"
            >
              <FaExclamationCircle /> {i.label}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
};

const Thumb = ({ image, size }) => (
  <span
    className={`${size} rounded-xl bg-gray-shadow10 flex items-center justify-center overflow-hidden shrink-0`}
  >
    {image?.url ? (
      <Image
        src={image.url}
        alt=""
        width={96}
        height={96}
        className="h-full w-full object-cover"
        unoptimized
      />
    ) : (
      <Image src="/assets/shopping-bag.png" alt="" width={28} height={28} />
    )}
  </span>
);

const Section = ({ title, onEdit, editLabel, bad, children }) => (
  <section
    className={`px-4 py-3 border-t ${bad ? 'border-error bg-red-50' : 'border-gray-border'}`}
  >
    <div className="flex items-center justify-between gap-2 mb-1">
      <h3 className="text-sm font-semibold">{title}</h3>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="flex items-center gap-1 rounded-md border border-brand-blue px-3 py-1.5 text-sm text-brand-blue hover:bg-brand-blue hover:text-white"
        >
          <FaPen className="text-xs" /> {editLabel}
        </button>
      )}
    </div>
    {children}
  </section>
);

// "Walk-in ₦2,500 · Online ₦2,800" and the tax in a line
export const PriceSummary = ({ product, bands, taxBands, money }) => {
  const prices = bands.map((band) => ({
    band,
    price: Number(product.pricing?.find((p) => p.band === band)?.price) || 0,
  }));
  const taxes = taxBands.map((tb) => {
    const t = product.productTax?.find((x) => x.taxBand === tb._id);
    if (t?.isTaxExcluded) return `${tb.name}: exempt`;
    const parts = [];
    if (Number(t?.taxPercentage) > 0) parts.push(`+${t.taxPercentage}%`);
    if (Number(t?.additionalTaxAmount) > 0)
      parts.push(`+${money(t.additionalTaxAmount)}`);
    return `${tb.name}: ${parts.length ? parts.join(' ') : 'no extra tax'}`;
  });
  return (
    <div className="flex flex-col gap-1 text-sm">
      {prices.length ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1">
          {prices.map((p) => (
            <span key={p.band}>
              <span className="text-text-gray">{p.band}</span>{' '}
              <span className={p.price > 0 ? 'font-semibold' : 'text-error'}>
                {p.price > 0 ? money(p.price) : 'not set'}
              </span>
            </span>
          ))}
        </p>
      ) : (
        <p className="text-text-gray">No price bands yet.</p>
      )}
      {taxes.length > 0 && (
        <p className="text-xs text-text-gray leading-snug">
          {taxes.join(' · ')}
        </p>
      )}
    </div>
  );
};

// made to order: the customer waits for it (walk-in and online), and how long it takes. A branch
// can have its own time (Online store > Products).
const MadeToOrder = ({ product, onChange, issue, showErrors }) => {
  const on = Boolean(product.madeToOrder);
  const id = React.useId();
  return (
    <div className="sm:col-span-2 rounded-md border border-gray-border px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-2">
      <label className="flex items-start gap-2 text-sm cursor-pointer flex-1 min-w-[14rem]">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => onChange({ madeToOrder: e.target.checked })}
          className="mt-1 h-4 w-4 accent-brand-blue"
        />
        <span>
          <span className="font-medium">Made to order</span>
          <span className="block text-xs text-text-gray">
            The customer waits while it is made, at the till and online. It is
            made only once paid.
          </span>
        </span>
      </label>
      {on && (
        <label htmlFor={id} className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Ready in (minutes)</span>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_PREP_MINUTES}
            step={1}
            value={product.prepMinutes ?? ''}
            onChange={(e) => onChange({ prepMinutes: e.target.value })}
            placeholder="e.g. 15"
            className={`w-28 h-10 rounded-md border px-3 text-text-black bg-white ${showErrors && issue ? 'border-error' : 'border-gray-border'}`}
          />
          {showErrors && issue && (
            <span className="text-xs text-error">{issue.label}</span>
          )}
        </label>
      )}
    </div>
  );
};

export default ProductCard;
