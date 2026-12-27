/*
  The product details response, in the shape the product editor's helpers use
  (product-editor/productChecks), so this page shows the same summaries and the same till maths
  as the create and edit pages.
    productData.productTax: [{ taxBand: { _id, name, rates: { rate } }, isTaxExcluded,
                               taxDetails: { taxPercentage, additionalTaxAmount } }]
    productData.components[].materialChoices[].material: { _id, name, unitOfMeasurement }
*/
export const toEditorShape = (productData) => {
  const pricing = (productData?.pricing || []).map((p) => ({
    band: p.band,
    price: Number(p.price) || 0,
    effectiveDate: p.effectiveDate,
    setBy: p.setBy,
  }));

  const taxBands = (productData?.productTax || [])
    .filter((t) => t?.taxBand?._id)
    .map((t) => ({
      _id: t.taxBand._id,
      name: t.taxBand.name || 'Tax band',
      rate: Number(t.taxBand?.rates?.rate) || 0,
    }));

  const productTax = (productData?.productTax || [])
    .filter((t) => t?.taxBand?._id)
    .map((t) => ({
      taxBand: t.taxBand._id,
      isTaxExcluded: Boolean(t.isTaxExcluded),
      taxPercentage: Number(t.taxDetails?.taxPercentage) || 0,
      additionalTaxAmount: Number(t.taxDetails?.additionalTaxAmount) || 0,
    }));

  const materials = new Map();
  const components = (productData?.components || []).map((comp) => ({
    categoryName: comp?.categoryName || '',
    isOptional: Boolean(comp?.isOptional),
    materialChoices: (comp?.materialChoices || []).map((mc) => {
      const m = mc?.material || {};
      if (m._id) materials.set(m._id, m);
      return {
        material: m._id,
        quantity: mc?.quantity || 0,
        additionalPrice: (mc?.additionalPrice || []).map((ap) => ({
          band: ap.band,
          price: Number(ap.price) || 0,
        })),
      };
    }),
  }));

  return {
    product: {
      _id: productData?._id,
      name: productData?.name || '',
      category: productData?.category?.name || '',
      description: productData?.description || '',
      barcode: productData?.barcode || '',
      madeToOrder: Boolean(productData?.madeToOrder),
      prepMinutes: productData?.prepMinutes || '',
      image: productData?.imageURL ? { url: productData.imageURL } : null,
      pricing,
      productTax,
      components,
    },
    bands: pricing.map((p) => p.band),
    taxBands,
    materials: [...materials.values()],
  };
};
