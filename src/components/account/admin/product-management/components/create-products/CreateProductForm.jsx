import React from 'react';
import { FaPlus } from 'react-icons/fa';
import ProductCard from '../product-editor/ProductCard';
import {
  blockingIssues,
  duplicateNames,
  duplicateBarcodes,
} from '../product-editor/productChecks';

/*
  The products being created, one card each. Only the card being worked on is open; the others
  fold to one line with their status. A bar at the bottom of the screen counts them and opens the
  review. The Components and Price & tax windows are opened by the page (onEdit).
*/
const CreateProductForm = ({
  products,
  setProducts,
  productCategories,
  emptyForm,
  bands,
  taxBands,
  materials,
  companyDetails,
  openIndex,
  setOpenIndex,
  onEdit, // (index, 'components' | 'price')
  onReview,
  showErrors,
  cardRefs,
}) => {
  const ctx = { bands, taxBands, materials };
  const dupes = duplicateNames(products);
  const isDuplicate = (p) => dupes.has((p.name || '').trim().toLowerCase());
  const barcodeDupes = duplicateBarcodes(products);
  const isDuplicateBarcode = (p) => barcodeDupes.has((p.barcode || '').trim());
  const needsWork = products.filter(
    (p) =>
      blockingIssues(p, ctx).length > 0 ||
      isDuplicate(p) ||
      isDuplicateBarcode(p)
  ).length;

  const update = (index) => (change) =>
    setProducts((prev) =>
      prev.map((p, i) =>
        i === index
          ? typeof change === 'function'
            ? change(p)
            : { ...p, ...change }
          : p
      )
    );

  const addProduct = () => {
    setProducts((prev) => [...prev, { ...emptyForm }]);
    setOpenIndex(products.length);
    setTimeout(
      () =>
        cardRefs.current[products.length]?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        }),
      60
    );
  };

  const removeProduct = (index) => {
    if (products.length === 1) {
      setProducts([{ ...emptyForm }]);
      setOpenIndex(0);
      return;
    }
    setProducts((prev) => prev.filter((_, i) => i !== index));
    setOpenIndex((cur) =>
      cur > index ? cur - 1 : Math.min(cur, products.length - 2)
    );
  };

  const reset = () => {
    setProducts([{ ...emptyForm }]);
    setOpenIndex(0);
  };

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-text-black leading-tight">
            New products
          </h2>
          <p className="text-sm text-text-gray leading-snug">
            Fill in each product, then review and create them together.
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="text-sm text-text-gray hover:text-error hover:underline shrink-0"
        >
          Start over
        </button>
      </div>

      {products.map((product, index) => (
        <div
          key={index}
          ref={(el) => (cardRefs.current[index] = el)}
          className="scroll-mt-28"
        >
          <ProductCard
            product={product}
            number={index + 1}
            onChange={update(index)}
            categories={productCategories}
            bands={bands}
            taxBands={taxBands}
            materials={materials}
            companyDetails={companyDetails}
            open={openIndex === index}
            onToggle={() => setOpenIndex(openIndex === index ? -1 : index)}
            onRemove={() => removeProduct(index)}
            onEditComponents={() => onEdit(index, 'components')}
            onEditPrice={() => onEdit(index, 'price')}
            duplicateName={isDuplicate(product)}
            duplicateBarcode={isDuplicateBarcode(product)}
            showErrors={showErrors}
          />
        </div>
      ))}

      <button
        type="button"
        onClick={addProduct}
        className="flex items-center justify-center gap-2 h-12 rounded-xl border-2 border-dashed border-gray-border text-brand-blue hover:border-brand-blue hover:bg-blue-shadow10"
      >
        <FaPlus /> Add another product
      </button>

      {/* bottom bar */}
      <div className="sticky bottom-0 z-20 -mx-2 md:-mx-0 mt-2 bg-white border-t md:border md:rounded-xl border-gray-border shadow-[0_-4px_12px_rgba(0,0,0,0.06)] px-4 py-3 flex items-center justify-between gap-3">
        <span className="text-sm leading-snug">
          <span className="font-semibold">
            {products.length} product{products.length === 1 ? '' : 's'}
          </span>
          {needsWork > 0 ? (
            <span className="text-error">
              {' '}
              · {needsWork} need{needsWork === 1 ? 's' : ''} attention
            </span>
          ) : (
            <span className="text-green-700"> · ready</span>
          )}
        </span>
        <button
          type="button"
          onClick={onReview}
          className="h-11 px-5 rounded-lg bg-brand-blue text-white hover:bg-blue-shadow1 shrink-0"
        >
          Review &amp; create
        </button>
      </div>
    </div>
  );
};

export default CreateProductForm;
