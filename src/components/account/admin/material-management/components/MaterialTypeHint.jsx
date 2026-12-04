import React from 'react';

/*
  What a material's type means at the till, shown under the type picker.
  Packaging (e.g. a paper bag, a takeaway box) never shows on the till: the customer gets it with
  the product, so it is used up whenever a product that has it is sold. Something sold on its own
  should be a raw material.
*/
const MaterialTypeHint = ({ type }) =>
  type === 'packaging' ? (
    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md p-2 max-w-md">
      Packaging never shows on the till. It is used up automatically whenever a
      product that includes it is sold. If you also sell it on its own, make it
      a raw material instead.
    </p>
  ) : type === 'raw-material' ? (
    <p className="text-xs text-text-gray max-w-md">
      A raw material can be offered as a choice on the till, e.g. the drink that
      comes with a meal.
    </p>
  ) : null;

export default MaterialTypeHint;
