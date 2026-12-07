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

/*
  Sales Details for sales still on this till, the way the server's report works it out
  (Backend reportController salesDetailsReport), from the till's product list: each product sold
  with the choices made added up, grouped by its components (categoryName). Revenue is the line
  value without tax: (price + the options' extra charges) x quantity. A component with one fixed
  choice is not shown; a choice no component has now is under "Other choices". Free products given
  as rewards are not counted.
  -> { products: [{ product: { _id, name, category }, units, revenue, sales, groups: [{ name,
       optional, choices: [{ material: { _id, name }, units, share, extra }], none }] }],
       totals: { products, units, revenue, sales } }
*/
const r2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
const r1 = (n) => Math.round(Number(n || 0) * 10) / 10;

export const offlineDetails = (sales = [], products = []) => {
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const names = new Map();
  for (const p of products) {
    for (const c of p.components || []) {
      for (const m of c.materialChoices || []) {
        if (m.material?._id) names.set(idOf(m.material), m.material.name || '');
      }
    }
  }

  const per = new Map(); // product id -> { units, revenue, saleKeys, chosen: Map option -> { units, extra } }
  sales.forEach((sale, i) => {
    const key = sale.orderId || `sale-${i}`;
    for (const item of sale.items || []) {
      const id = String(item.product || '');
      if (!id) continue;
      const quantity = Number(item.quantity) || 0;
      const options = (item.selectedOptions || []).filter((o) => o?.optionId);
      const extraEach = options.reduce(
        (s, o) => s + (Number(o.optionAdditionalPrice) || 0),
        0
      );
      const row = per.get(id) || {
        units: 0,
        revenue: 0,
        saleKeys: new Set(),
        chosen: new Map(),
      };
      row.units += quantity;
      row.revenue += quantity * ((Number(item.price) || 0) + extraEach);
      row.saleKeys.add(key);
      for (const o of options) {
        const c = row.chosen.get(String(o.optionId)) || { units: 0, extra: 0 };
        c.units += quantity;
        c.extra += quantity * (Number(o.optionAdditionalPrice) || 0);
        row.chosen.set(String(o.optionId), c);
      }
      per.set(id, row);
    }
  });

  const out = [...per.entries()]
    .map(([id, p]) => {
      const product = byId.get(id);
      const used = new Set();
      const choiceRow = (optionId) => {
        const c = p.chosen.get(optionId);
        return {
          material: {
            _id: optionId,
            name: names.get(optionId) || 'Choice not in the till’s list',
          },
          units: c?.units || 0,
          share: p.units > 0 ? r1(((c?.units || 0) / p.units) * 100) : 0,
          extra: r2(c?.extra || 0),
        };
      };
      const groups = (product?.components || [])
        .filter((c) => (c.materialChoices || []).length > 1 || c.isOptional)
        .map((c, i) => {
          const ids = [
            ...new Set((c.materialChoices || []).map((m) => idOf(m.material))),
          ];
          const choices = ids.map(choiceRow).sort((a, b) => b.units - a.units);
          const picked = choices.reduce((s, ch) => s + ch.units, 0);
          return {
            name: c.categoryName || `Choice ${i + 1}`,
            optional: Boolean(c.isOptional),
            choices,
            none: c.isOptional ? Math.max(p.units - picked, 0) : 0,
          };
        });
      for (const c of product?.components || []) {
        for (const m of c.materialChoices || []) used.add(idOf(m.material));
      }
      const other = [...p.chosen.keys()].filter((x) => !used.has(x));
      if (other.length) {
        groups.push({
          name: 'Other choices',
          optional: true,
          choices: other.map(choiceRow).sort((a, b) => b.units - a.units),
          none: 0,
        });
      }
      return {
        product: {
          _id: id,
          name: product?.name || 'Product not in the till’s list',
          category:
            (typeof product?.category === 'object'
              ? product?.category?.name
              : product?.category) || '',
        },
        units: p.units,
        revenue: r2(p.revenue),
        sales: p.saleKeys.size,
        groups,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.units - a.units);

  return {
    products: out,
    totals: {
      products: out.length,
      units: out.reduce((s, p) => s + p.units, 0),
      revenue: r2(out.reduce((s, p) => s + p.revenue, 0)),
      sales: sales.length,
    },
  };
};

/*
  The money sales still on this till took, per payment method (as the server's Sales by Payment
  Type counts it once they arrive): what each checkout collected (payment.amountPaidNow) under its
  method (payment.paymentType). A checkout that collected nothing (a scheduled order to pay later)
  is counted apart. Refunds are never made at the till, so there are none here.
  -> { methods: [{ method, amount, checkouts }] (most money first), collected, checkouts,
       nothingCollected: { checkouts, value (those sales' value) } }
*/
export const offlinePayments = (sales = []) => {
  const methods = new Map();
  let nothing = 0;
  let nothingValue = 0;
  for (const sale of sales) {
    const pay = sale.payment || {};
    const amount = Number(pay.amountPaidNow) || 0;
    if (!pay.paymentType || amount <= 0) {
      nothing += 1;
      nothingValue += Number(sale.totalAmount) || 0;
      continue;
    }
    const row = methods.get(pay.paymentType) || {
      method: pay.paymentType,
      amount: 0,
      checkouts: 0,
    };
    row.amount = r2(row.amount + amount);
    row.checkouts += 1;
    methods.set(pay.paymentType, row);
  }
  const list = [...methods.values()].sort((a, b) => b.amount - a.amount);
  return {
    methods: list,
    collected: r2(list.reduce((s, m) => s + m.amount, 0)),
    checkouts: list.reduce((s, m) => s + m.checkouts, 0),
    nothingCollected: { checkouts: nothing, value: r2(nothingValue) },
  };
};
