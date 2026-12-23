import { verifyInputText } from '@/utilities/verifyInput';
import { barcodeProblem, cleanBarcode } from '@/utilities/barcode';

/*
  Shared by the create and edit product pages: what is missing on a product, short summaries of
  its components and prices, and what the till will charge.

  ctx: { bands: [name], taxBands: [{ _id, name, rate }], materials: [{ _id, name, unitOfMeasurement }] }
*/

const validBands = (bands) =>
  (bands || []).filter((b) => b !== null && b !== undefined);
const validTaxBands = (taxBands) => (taxBands || []).filter(Boolean);
const isSet = (v) => v !== undefined && v !== null && v !== '';

// section: where the user fixes it ('basics' | 'components' | 'price')
// blocking: the product cannot be saved until it is fixed (otherwise a reminder)

export const productIssues = (product, ctx) => {
  const issues = [];
  const add = (section, label, blocking = true) =>
    issues.push({ section, label, blocking });
  if (!product) return issues;

  const name = (product.name || '').trim();
  if (!name) add('basics', 'Enter a name');
  else {
    const check = verifyInputText(name);
    if (!check.passed) add('basics', `Name: ${check.message}`);
  }
  if (!(product.category || '').trim()) add('basics', 'Choose a category');
  const description = (product.description || '').trim();
  if (!description) add('basics', 'Write a short description');
  else {
    const check = verifyInputText(description);
    if (!check.passed) add('basics', `Description: ${check.message}`);
  }

  const components = product.components || [];
  // the old rule ("at least one component with material choices is required")
  if (!components.length) add('components', 'Add at least one component');
  if (
    components.some((c) =>
      (c.materialChoices || []).some((mc) => !(Number(mc.quantity) > 0))
    )
  ) {
    add('components', 'Every component needs a quantity above 0');
  }

  const missingPrice = validBands(ctx.bands).filter(
    (band) =>
      !(Number(product.pricing?.find((p) => p.band === band)?.price) > 0)
  );
  if (missingPrice.length)
    add('price', `Set a price for ${missingPrice.join(', ')}`);

  const unsetTax = validTaxBands(ctx.taxBands).filter((tb) => {
    const t = product.productTax?.find((x) => x.taxBand === tb._id);
    if (!t) return false; // filled with 0 when the price window opens; 0 is allowed
    return (
      !t.isTaxExcluded &&
      (!isSet(t.taxPercentage) || !isSet(t.additionalTaxAmount))
    );
  });
  if (unsetTax.length)
    add(
      'price',
      `Fill in the tax for ${unsetTax.map((t) => t.name).join(', ')}`
    );

  const barcodeIssue = barcodeProblem(cleanBarcode(product.barcode));
  if (barcodeIssue) add('basics', barcodeIssue);

  const prepIssue = prepProblem(product);
  if (prepIssue) add('basics', prepIssue);

  // reminders
  if (!product.image) add('basics', 'No picture', false);
  return issues;
};

// made to order (the customer waits for it, walk-in and online): a time of 1..MAX_PREP_MINUTES.
// The same rule as the server (utilities/prepTime.js)
export const MAX_PREP_MINUTES = 600;
export const prepProblem = (product) => {
  if (!product.madeToOrder) return null;
  const m = Number(product.prepMinutes);
  if (product.prepMinutes === '' || product.prepMinutes == null)
    return 'Preparation time: how many minutes it takes';
  if (!Number.isInteger(m) || m < 1 || m > MAX_PREP_MINUTES)
    return `Preparation time: whole minutes, 1 to ${MAX_PREP_MINUTES}`;
  return null;
};

// what the server saves: made to order and its minutes (the minutes kept only when it is on)
export const prepFields = (product) =>
  product.madeToOrder
    ? { madeToOrder: true, prepMinutes: Number(product.prepMinutes) }
    : { madeToOrder: false };

export const blockingIssues = (product, ctx) =>
  productIssues(product, ctx).filter((i) => i.blocking);

// duplicate names in a batch (case-insensitive) -> Set of lower-case names
export const duplicateNames = (products) => {
  const seen = new Set();
  const dupes = new Set();
  products.forEach((p) => {
    const key = (p.name || '').trim().toLowerCase();
    if (!key) return;
    if (seen.has(key)) dupes.add(key);
    seen.add(key);
  });
  return dupes;
};

// barcodes used twice in a batch -> Set of barcodes
export const duplicateBarcodes = (products) => {
  const seen = new Set();
  const dupes = new Set();
  products.forEach((p) => {
    const key = (p.barcode || '').trim();
    if (!key) return;
    if (seen.has(key)) dupes.add(key);
    seen.add(key);
  });
  return dupes;
};

export const materialName = (materials, id) =>
  (materials || []).find((m) => m._id === id)?.name ||
  'Material no longer available';

const materialUnit = (materials, id) =>
  (materials || []).find((m) => m._id === id)?.unitOfMeasurement?.name || '';

// one line per component: "Drink: Coke or Fanta (+₦100 in Walk-in)"
export const componentLines = (product, materials, money, firstBand) =>
  (product?.components || []).map((comp) => {
    const choices = comp.materialChoices || [];
    const names = choices.map((mc, i) => {
      const qty = Number(mc.quantity) || 0;
      const unit = materialUnit(materials, mc.material);
      const base = `${materialName(materials, mc.material)}${
        choices.length === 1 ? ` · ${qty}${unit ? ` ${unit}` : ''}` : ''
      }`;
      const extra =
        Number(mc.additionalPrice?.find((p) => p.band === firstBand)?.price) ||
        0;
      return i > 0 && extra > 0 ? `${base} (+${money(extra)})` : base;
    });
    return {
      title: comp.categoryName || (choices.length > 1 ? 'Choice' : ''),
      text: names.join(' or '),
      optional: Boolean(comp.isOptional),
      choices: choices.length,
    };
  });

/*
  What the till charges for one unit, before discounts (CartBillCalculationFunctions):
    net + the product's own tax % of it + its fixed tax amount + the tax band's VAT % of it
  (an exempt product pays neither its own tax nor VAT).
  includesTax (company.pricesIncludeTax): `price` is the shelf price, what the customer pays, and the
  net is worked out of it as the server does for the till (Backend utilities/shelfPrices.js):
    net = (price - fixed tax) / (1 + (tax % + VAT %) / 100)
  Otherwise `price` is the net and the tax goes on top.
  -> { total, net, productTax, vat, exempt }
*/
export const chargedPrice = (price, tax, taxBand, includesTax = false) => {
  const entered = Number(price) || 0;
  if (tax?.isTaxExcluded)
    return {
      total: entered,
      net: entered,
      productTax: 0,
      vat: 0,
      exempt: true,
    };
  const percent = Number(tax?.taxPercentage) || 0;
  const fixed = Number(tax?.additionalTaxAmount) || 0;
  const vatRate = Number(taxBand?.rate) || 0;
  const net = includesTax
    ? (Math.max(0, entered - fixed) * 100) / (100 + percent + vatRate)
    : entered;
  const own = (net * percent) / 100 + fixed;
  const vat = (net * vatRate) / 100;
  return {
    total: includesTax && entered >= fixed ? entered : net + own + vat,
    net,
    productTax: own,
    vat,
    exempt: false,
  };
};

export const moneyFormatter = (companyDetails) => {
  const symbol = companyDetails?.currency?.symbol || '';
  return (v) =>
    `${symbol}${(Number(v) || 0).toLocaleString('en', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
};

export { validBands, validTaxBands };
