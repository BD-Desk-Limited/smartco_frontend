/*
  Cash discounts (cash rewards: a fixed amount and/or a % off).
  When prices include tax (the server marks the products: pricesIncludeTax / shelfPrice), the
  discount is promised on what the customer pays: "100 off" takes exactly 100 off the total and
  "10% off" is 10% of the lines with tax. The till works before tax, so the promised discount is
  turned into the discount before tax that, with the VAT it saves, comes to the promised amount:
    before tax = promised / (1 + VAT%)        (while the taxable lines cover it)
  The product's own tax is not discounted. Reports record the discount before tax (it is what the
  sale's subtotal + tax - total gives). When prices are before tax, the discount is promised on the
  subtotal before tax and taken off it as it is.
*/

// the cart's prices are shelf prices (tax included)
const pricesIncludeTax = (cartItems) =>
  (cartItems || []).some(
    (item) =>
      item?.product?.pricesIncludeTax === true ||
      (item?.product?.shelfPrice !== undefined &&
        item?.product?.shelfPrice !== null)
  );

// the lines that pay VAT, before tax
const taxableSubtotal = (cartItems) =>
  (cartItems || []).reduce(
    (acc, item) => (taxfreeProduct(item) ? acc : acc + itemTotalCost(item)),
    0
  );

// the lines with their tax (what the customer pays for them), before discounts
const shelfSubtotal = (cartItems, workBranchVATRate) =>
  (cartItems || []).reduce(
    (acc, item) => acc + itemGrossCost(item, workBranchVATRate),
    0
  );

// the amount a % off is taken from: the lines with tax when prices include it, else before tax
const discountBase = (cartItems, workBranchVATRate) =>
  pricesIncludeTax(cartItems)
    ? shelfSubtotal(cartItems, workBranchVATRate)
    : subtotal(cartItems);

// the discount the customer was promised, in the prices they see
const promisedCashDiscount = (cashDiscounts, cartItems, workBranchVATRate) => {
  const base = discountBase(cartItems, workBranchVATRate);
  return (cashDiscounts || []).reduce(
    (total, offer) =>
      total +
      (offer?.amountDiscount || 0) +
      ((offer?.percentageDiscount || 0) / 100) * base,
    0
  );
};

// a promised discount -> the discount before tax that the bill takes off
const discountBeforeTax = (promised, cartItems, workBranchVATRate) => {
  if (!(promised > 0)) return 0;
  if (!pricesIncludeTax(cartItems)) return promised;
  const rate = (workBranchVATRate || 0) / 100;
  const taxable = taxableSubtotal(cartItems);
  // beyond the taxable lines there is no more VAT to save
  return promised <= taxable * (1 + rate)
    ? promised / (1 + rate)
    : promised - taxable * rate;
};

// the cash discount the bill takes off, before tax
const getTotalCashOfferDiscount = (
  cashDiscounts,
  cartItems,
  workBranchVATRate = 0
) =>
  discountBeforeTax(
    promisedCashDiscount(cashDiscounts, cartItems, workBranchVATRate),
    cartItems,
    workBranchVATRate
  );

// VAT on the taxable lines after the cash discount (never below 0)
const getVATAmount = (cartItems, cashDiscounts, workBranchVATRate) => {
  const totalTaxable =
    taxableSubtotal(cartItems) -
    getTotalCashOfferDiscount(cashDiscounts, cartItems, workBranchVATRate);
  return (Math.max(0, totalTaxable) * (workBranchVATRate || 0)) / 100 || 0;
};

const getTotal = (cartItems, cashDiscounts, productsTax, workBranchVATRate) => {
  const vatAmount = getVATAmount(cartItems, cashDiscounts, workBranchVATRate);
  const total =
    subtotal(cartItems) -
    getTotalCashOfferDiscount(cashDiscounts, cartItems, workBranchVATRate) +
    productsTax(cartItems) +
    vatAmount;
  return total;
};

const productsTax = (cartItems) =>
  cartItems?.reduce((acc, item) => {
    return acc + productItemTax(item) * item.quantity;
  }, 0);

const handleOptionAdditionalCost = (item) => {
  const optionAdditionalCost = item?.choices?.reduce((acc, obj) => {
    const additionalCost = obj.choice?.additionalPrice || 0;
    return acc + additionalCost;
  }, 0);
  return optionAdditionalCost;
};

const itemUnitCost = (item) => {
  const basePrice = item?.product?.price || 0;
  const itemTotalPrice = basePrice + handleOptionAdditionalCost(item);
  return itemTotalPrice;
};

const itemTotalCost = (item) => {
  const unitCost = itemUnitCost(item);
  const totalCost = unitCost * item?.quantity;
  return totalCost;
};

const productItemTax = (item) => {
  const taxableTaxRate = item?.product?.productTax?.baseTax || 0;
  const additionalTaxAmount =
    item?.product?.productTax?.additionalTaxAmount || 0;
  const unitCost = itemUnitCost(item);
  const taxAmount = (unitCost * taxableTaxRate) / 100;
  return taxAmount + additionalTaxAmount;
};

const subtotal = (cartItems) =>
  cartItems?.reduce((acc, item) => {
    return acc + itemTotalCost(item);
  }, 0);

const taxfreeProduct = (item) => {
  return item?.product?.productTax?.isTaxExcluded || false;
};

/*
  A line with its tax, before discounts: what the customer pays for it (the shelf price x quantity
  when prices include tax). Net (itemTotalCost) + the product's own tax + VAT unless exempt.
*/
const itemGrossCost = (item, workBranchVATRate) => {
  const net = itemTotalCost(item);
  const vat = taxfreeProduct(item) ? 0 : (net * (workBranchVATRate || 0)) / 100;
  return net + productItemTax(item) * (item?.quantity || 0) + vat;
};

// an option's extra price with tax: the shelf price the server sent, else worked out like the line's
const optionGrossPrice = (choice, item, workBranchVATRate) => {
  if (
    choice?.shelfAdditionalPrice !== undefined &&
    choice?.shelfAdditionalPrice !== null
  )
    return Number(choice.shelfAdditionalPrice) || 0;
  const extra = Number(choice?.additionalPrice) || 0;
  const rate =
    (item?.product?.productTax?.baseTax || 0) +
    (taxfreeProduct(item) ? 0 : workBranchVATRate || 0);
  return extra + (extra * rate) / 100;
};

// `total` shared by `weights` in 2-decimal amounts that add up exactly to it (e.g. a sale's VAT across
// its lines); the rounding difference goes to the last line with a weight
const shareAmount = (total, weights) => {
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const sum = weights.reduce((s, w) => s + w, 0);
  if (!(total > 0) || !(sum > 0)) return weights.map(() => 0);
  const parts = weights.map((w) => r2((total * w) / sum));
  const drift = r2(total - parts.reduce((s, p) => s + p, 0));
  if (drift !== 0) {
    const last = weights.reduce((best, w, i) => (w > 0 ? i : best), -1);
    parts[last] = r2(parts[last] + drift);
  }
  return parts;
};

export {
  pricesIncludeTax,
  shelfSubtotal,
  discountBase,
  promisedCashDiscount,
  discountBeforeTax,
  shareAmount,
  itemGrossCost,
  optionGrossPrice,
  getVATAmount,
  getTotalCashOfferDiscount,
  getTotal,
  productsTax,
  itemUnitCost,
  itemTotalCost,
  productItemTax,
  subtotal,
  handleOptionAdditionalCost,
  taxfreeProduct,
};
