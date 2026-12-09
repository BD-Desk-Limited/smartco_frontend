import { chargedPrice } from './productChecks';

/*
  A product's price, tax, cost and margin at each branch, for the price window (SetPrices).
  check: what /products/price-check returns ({ pricesIncludeTax, branches, costs, packaging }).

  Cost of one unit at a branch: the materials it always uses, each at its latest real cost at that
  branch (the server picks it from the newest batch). Like a sale with no options chosen (Backend
  utilities/stockDeduction.js): a packaging component's first choice, and a component that is not
  optional and has one choice. A component that is not optional but has several choices is costed
  at its first choice (`withChoice`), since the customer must pick one. Optional components are left
  out. A material with no cost yet at the branch is listed in `missing` and counts as 0.

  -> [{ branch, price, total, net, productTax, vat, exempt, cost, missing, margin, marginPct,
        withChoice, next: { effectiveDate, rate, net, margin, marginPct } | null }]
*/

// [{ material, quantity }] one unit always uses; withChoice: a required choice is costed at its first
export const usedMaterials = (components, packaging = []) => {
  const isPackaging = new Set(packaging.map(String));
  const used = [];
  let withChoice = false;
  for (const comp of components || []) {
    const choices = (comp.materialChoices || []).filter((c) => c.material);
    if (!choices.length) continue;
    const allPackaging = choices.every((c) =>
      isPackaging.has(String(c.material))
    );
    if (allPackaging || (!comp.isOptional && choices.length === 1)) {
      used.push(choices[0]);
    } else if (!comp.isOptional) {
      used.push(choices[0]);
      withChoice = true;
    }
  }
  return {
    used: used.map((c) => ({
      material: String(c.material),
      quantity: Number(c.quantity) || 0,
    })),
    withChoice,
  };
};

// the materials whose cost the window needs
export const materialIdsOf = (components) => [
  ...new Set(
    (components || []).flatMap((comp) =>
      (comp.materialChoices || [])
        .filter((c) => c.material)
        .map((c) => String(c.material))
    )
  ),
];

const margins = (net, cost) => ({
  margin: net - cost,
  marginPct: net > 0 ? ((net - cost) / net) * 100 : null,
});

export const branchFigures = (product, check) => {
  if (!check) return [];
  const includesTax = check.pricesIncludeTax !== false;
  const { used, withChoice } = usedMaterials(
    product?.components,
    check.packaging
  );
  return (check.branches || [])
    .filter((b) => b.status !== 'inactive')
    .map((branch) => {
      const price =
        Number(product?.pricing?.find((p) => p.band === branch.band)?.price) ||
        0;
      const tax = branch.taxBand
        ? product?.productTax?.find(
            (t) => String(t.taxBand) === String(branch.taxBand._id)
          )
        : null;
      const now = chargedPrice(price, tax, branch.taxBand, includesTax);

      let cost = 0;
      const missing = [];
      used.forEach(({ material, quantity }) => {
        const unitCost = check.costs?.[material]?.[String(branch._id)];
        if (unitCost === undefined) missing.push(material);
        else cost += quantity * unitCost;
      });

      const upcoming = branch.taxBand?.next;
      const later = upcoming
        ? chargedPrice(price, tax, { rate: upcoming.rate }, includesTax)
        : null;
      return {
        branch,
        price,
        ...now,
        cost,
        missing,
        withChoice,
        ...margins(now.net, cost),
        next:
          later && (later.net !== now.net || later.total !== now.total)
            ? {
                effectiveDate: upcoming.effectiveDate,
                rate: upcoming.rate,
                total: later.total,
                net: later.net,
                ...margins(later.net, cost),
              }
            : null,
      };
    });
};
