import React from 'react';

const when = (d) => (d ? new Date(d).toLocaleString() : '-');

// "About": the full description, then who created and last changed the product, and when.
const ProductDescriptionSection = ({ productData }) => (
  <section
    id="about"
    className="scroll-mt-28 rounded-xl border border-gray-border bg-white p-4 flex flex-col gap-3"
  >
    <h2 className="font-semibold text-text-black">About</h2>
    <p className="text-sm text-text-black leading-relaxed whitespace-pre-wrap break-words">
      {productData?.description || (
        <span className="text-text-gray">No description for this product.</span>
      )}
    </p>
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm border-t border-gray-border pt-3">
      <div>
        <dt className="text-xs text-text-gray">Created</dt>
        <dd>
          {when(productData?.createdAt)}
          {productData?.createdBy?.fullName && (
            <span className="text-text-gray">
              {' '}
              by {productData.createdBy.fullName}
            </span>
          )}
        </dd>
      </div>
      <div>
        <dt className="text-xs text-text-gray">Last changed</dt>
        <dd>
          {when(productData?.updatedAt)}
          {productData?.updatedBy?.fullName && (
            <span className="text-text-gray">
              {' '}
              by {productData.updatedBy.fullName}
            </span>
          )}
        </dd>
      </div>
    </dl>
  </section>
);

export default ProductDescriptionSection;
