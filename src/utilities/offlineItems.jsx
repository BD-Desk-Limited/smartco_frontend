/*
  The items (materials) sales still on this till (offline, not yet on the server) used, worked out
  here the way the server does when they arrive (Backend utilities/stockDeduction.js
  productConsumption), from the till's product list:
    - each component: the option chosen for it (its amount, x the quantity sold); none chosen, a
      required component with a single choice: that choice
    - an option chosen that no component matched: still used
    - the product's packaging (products[].packaging, sent with the till's list): always used
    - a prepared material is one item (its ingredients came off when it was made)
  Free products given as rewards (rewardSelections) count apart.
  -> { rows: [{ material: { _id, name, unit, type ('packaging' | null), category: '' }, sold,
       rewards, total, sales }], unknownProducts (products no longer in the till's list: not
       counted), withoutPackaging (the list is older than packaging being sent with it) }
*/
const r6 = (n) => Math.round(Number(n || 0) * 1e6) / 1e6;
const idOf = (m) => String(m?._id ?? m ?? '');

const consumption = (product, selectedOptions = [], quantity = 1) => {
  const used = new Map();
  const add = (material, amount) => {
    const id = idOf(material);
    if (!id || !(amount > 0)) return;
    used.set(id, r6((used.get(id) || 0) + amount));
  };
  const chosen = (selectedOptions || [])
    .filter((o) => o && o.optionId)
    .map((o) => ({
      id: String(o.optionId),
      amount: Number(o.quantity) > 0 ? Number(o.quantity) : 1,
      taken: false,
    }));
  for (const component of product?.components || []) {
    const choices = component.materialChoices || [];
    const ids = new Set(choices.map((c) => idOf(c.material)));
    const match = chosen.find((c) => !c.taken && ids.has(c.id)); // one choice per component
    if (match) {
      match.taken = true;
      add(match.id, match.amount * quantity);
    } else if (!component.isOptional && choices.length === 1) {
      add(choices[0].material, (choices[0].quantity || 1) * quantity);
    }
  }
  chosen.filter((c) => !c.taken).forEach((c) => add(c.id, c.amount * quantity));
  for (const p of product?.packaging || []) {
    add(p.material, (Number(p.quantity) || 1) * quantity);
  }
  return used;
};

export const offlineItems = (sales = [], products = []) => {
  const byId = new Map(products.map((p) => [String(p._id), p]));
  // names and units, from the components' choices and the packaging
  const info = new Map();
  for (const p of products) {
    for (const c of p.components || []) {
      for (const choice of c.materialChoices || []) {
        const m = choice.material;
        if (m?._id && !info.has(String(m._id))) {
          info.set(String(m._id), {
            _id: String(m._id),
            name: m.name || '',
            unit: m.unit || '',
            type: null,
            category: '',
          });
        }
      }
    }
    for (const pk of p.packaging || []) {
      const m = pk.material;
      if (m?._id) {
        info.set(String(m._id), {
          _id: String(m._id),
          name: m.name || '',
          unit: m.unit || '',
          type: 'packaging',
          category: '',
        });
      }
    }
  }

  const rows = new Map();
  let unknownProducts = 0;
  const count = (product, options, quantity, kind, saleKey) => {
    for (const [id, amount] of consumption(product, options, quantity)) {
      const row = rows.get(id) || {
        material: info.get(id) || {
          _id: id,
          name: 'Item not in the till’s list',
          unit: '',
          type: null,
          category: '',
        },
        sold: 0,
        rewards: 0,
        total: 0,
        saleKeys: new Set(),
      };
      row[kind] = r6(row[kind] + amount);
      row.total = r6(row.total + amount);
      row.saleKeys.add(saleKey);
      rows.set(id, row);
    }
  };
  sales.forEach((sale, i) => {
    const key = sale.orderId || `sale-${i}`;
    for (const item of sale.items || []) {
      const product = byId.get(String(item.product));
      if (!product) {
        unknownProducts += 1;
        continue;
      }
      count(
        product,
        item.selectedOptions,
        Number(item.quantity) || 0,
        'sold',
        key
      );
    }
    for (const reward of sale.rewardSelections || []) {
      for (const gift of reward.products || []) {
        const product = byId.get(String(gift.productId));
        if (!product) {
          unknownProducts += 1;
          continue;
        }
        count(product, gift.selectedOptions, 1, 'rewards', key);
      }
    }
  });

  return {
    rows: [...rows.values()]
      .map(({ saleKeys, ...row }) => ({ ...row, sales: saleKeys.size }))
      .sort(
        (a, b) =>
          b.total - a.total || a.material.name.localeCompare(b.material.name)
      ),
    unknownProducts,
    withoutPackaging:
      products.length > 0 && products.every((p) => !Array.isArray(p.packaging)),
  };
};
