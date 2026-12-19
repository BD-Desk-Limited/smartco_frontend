/*
  The Menu Engineering Playground's figures (nothing is saved), from what
  /reports/profit/menu-engineering/playground returns ({ product, price, materials }).

  settings: { [materialId]: { source: 'latest' | 'batch' | 'recipe' | 'custom', batch, custom } }
    latest  the material's newest real batch cost at the branch (a prepared material with none yet:
            by its recipe)
    batch   one of its batches' cost
    recipe  a prepared material: its recipe at its ingredients' own settings
    custom  a cost typed in
  picks: { [componentIndex]: choiceIndex | null } (a required component: its first choice unless
  picked; an optional one: none unless picked; packaging: always, its first choice)
*/
const MAX_DEPTH = 6;

// one unit of a material at its setting -> { cost, missing (no cost known somewhere in it) }
export const materialCost = (id, byId, settings, depth = 0) => {
  const m = byId.get(String(id));
  if (!m || depth > MAX_DEPTH) return { cost: 0, missing: true };
  const s = settings[m._id] || { source: 'latest' };
  if (s.source === 'custom') {
    const typed = Number(s.custom);
    return Number.isFinite(typed) && s.custom !== ''
      ? { cost: typed, missing: false }
      : { cost: 0, missing: true };
  }
  if (s.source === 'batch') {
    const b = (m.batches || []).find((x) => String(x._id) === String(s.batch));
    if (b) return { cost: Number(b.unitCost) || 0, missing: false };
  }
  const byRecipe =
    m.isGroup &&
    (m.recipe || []).length > 0 &&
    (s.source === 'recipe' ||
      (s.source !== 'batch' &&
        (m.latestCost === null || m.latestCost === undefined)));
  if (byRecipe) {
    let cost = 0;
    let missing = false;
    m.recipe.forEach((r) => {
      const c = materialCost(r.material, byId, settings, depth + 1);
      cost += (Number(r.quantity) || 0) * c.cost;
      missing = missing || c.missing;
    });
    return { cost, missing };
  }
  if (m.latestCost === null || m.latestCost === undefined)
    return { cost: 0, missing: true };
  return { cost: Number(m.latestCost) || 0, missing: false };
};

// the materials one unit uses with the picks, and the extra prices of the chosen options
export const chosenLines = (components, picks, packagingIds) => {
  const packaging = new Set(packagingIds || []);
  const lines = [];
  (components || []).forEach((c, i) => {
    const choices = c.choices || [];
    if (!choices.length) return;
    const allPackaging = choices.every((ch) =>
      packaging.has(String(ch.material))
    );
    let pick = picks?.[i];
    if (pick === undefined) pick = allPackaging || !c.isOptional ? 0 : null;
    if (pick === null || pick < 0 || !choices[pick]) return;
    const ch = choices[pick];
    lines.push({
      component: i,
      material: String(ch.material),
      quantity: Number(ch.quantity) || 0,
      extraPrice: allPackaging ? 0 : Number(ch.extraPrice) || 0,
    });
  });
  return lines;
};

/*
  What the customer pays, the tax in it and the net price: shelf (and option extras) are shelf
  prices when prices include tax (the till's rule: net = (shelf - fixed) / (1 + (product tax % +
  VAT %) / 100); the fixed tax is per product, not per option), else net prices taxed on top.
*/
export const priceOf = (shelf, extras, price) => {
  const percent =
    (Number(price?.tax?.percent) || 0) +
    (price?.tax?.exempt ? 0 : Number(price?.vatRate) || 0);
  const fixed = Number(price?.tax?.fixed) || 0;
  const base = Number(shelf) || 0;
  const more = Number(extras) || 0;
  if (price?.includesTax) {
    const net =
      (Math.max(0, base - fixed) * 100) / (100 + percent) +
      (more * 100) / (100 + percent);
    const pays = base + more;
    return { pays, net, tax: pays - net };
  }
  const net = base + more;
  const tax = (net * percent) / 100 + fixed;
  return { pays: net + tax, net, tax };
};

// the whole picture for one unit
export const figuresOf = ({ data, shelf, picks, settings }) => {
  if (!data) return null;
  const byId = new Map((data.materials || []).map((m) => [String(m._id), m]));
  const packagingIds = (data.materials || [])
    .filter((m) => m.packaging)
    .map((m) => m._id);
  const lines = chosenLines(data.product?.components, picks, packagingIds).map(
    (l) => {
      const c = materialCost(l.material, byId, settings);
      return {
        ...l,
        unitCost: c.cost,
        cost: c.cost * l.quantity,
        missing: c.missing,
      };
    }
  );
  const extras = lines.reduce((s, l) => s + l.extraPrice, 0);
  const p = priceOf(shelf, extras, data.price);
  const cost = lines.reduce((s, l) => s + l.cost, 0);
  const margin = p.net - cost;
  return {
    lines,
    extras,
    ...p,
    cost,
    margin,
    marginPct: p.net > 0 ? (margin / p.net) * 100 : null,
    missing: lines.some((l) => l.missing),
  };
};
