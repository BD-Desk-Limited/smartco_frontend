import * as XLSX from 'xlsx';
import { activePacks } from '@/utilities/packs';

/*
  Purchase items from Excel. The template lists every material of the company, one row each, with
  its unit and pack sizes. Fill Quantity (or Packs) and Total_Cost on the rows bought; rows left
  empty are skipped. Every filled row is checked the same way as adding an item by hand
  (EnterQuantityPannel): quantity and total cost above 0, a known pack, an expiry date not passed.
  Nothing is added while any row has a problem.
*/
export const SHEET_NAME = 'Purchase items';
export const TEMPLATE_FILE = 'purchase-items-template.xlsx';

const COLUMNS = [
  'Material_ID',
  'Material',
  'Unit',
  'Pack',
  'Packs_Bought',
  'Quantity',
  'Total_Cost',
  'Brand',
  'Expiry_Date',
];

const INSTRUCTIONS = [
  ['How to fill this template'],
  [''],
  [
    '1. Every material is listed. Fill only the rows you bought; leave the rest empty.',
  ],
  [
    '2. Do not change Material_ID or Material. They tell SmartCo which material it is.',
  ],
  ['3. Quantity: how much came in, in the Unit shown (e.g. 25 for 25 kg).'],
  [
    '   Bought in packs? Put the pack name in Pack (one of "Pack sizes" on the Pack sizes sheet) and how many in Packs_Bought. Quantity is then worked out and can be left empty.',
  ],
  ['4. Total_Cost: what you paid for that row in all, not the price of one.'],
  ['5. Brand: optional.'],
  [
    '6. Expiry_Date: optional. A date in the future, e.g. 2027-03-31 or 2027-03-31 18:00.',
  ],
  ['7. Save the file and upload it on the purchase page.'],
  [''],
  [
    'The same item twice (e.g. two batches with different expiry dates)? Copy the row.',
  ],
];

const sortByName = (materials) =>
  [...(materials || [])].sort((a, b) =>
    String(a.name || '').localeCompare(String(b.name || ''))
  );

const unitName = (m) =>
  m?.unitOfMeasurement?.name ?? m?.unitOfMeasurement ?? '';

// destination: the receiving branch id (only its pack sizes), or null for all
export const downloadPurchaseTemplate = (materials, destination = null) => {
  const sorted = sortByName(materials);
  const rows = sorted.map((m) => ({
    Material_ID: String(m._id),
    Material: m.name,
    Unit: unitName(m),
    Pack: '',
    Packs_Bought: '',
    Quantity: '',
    Total_Cost: '',
    Brand: '',
    Expiry_Date: '',
  }));
  const items = XLSX.utils.json_to_sheet(rows, { header: COLUMNS });
  items['!cols'] = [
    { wch: 26 },
    { wch: 30 },
    { wch: 10 },
    { wch: 16 },
    { wch: 13 },
    { wch: 10 },
    { wch: 12 },
    { wch: 16 },
    { wch: 18 },
  ];

  const packRows = sorted.flatMap((m) =>
    activePacks(m, destination).map((p) => ({
      Material: m.name,
      'Pack sizes': p.name,
      [`How many in one`]: p.quantity,
      Unit: unitName(m),
    }))
  );
  const packs = XLSX.utils.json_to_sheet(
    packRows.length
      ? packRows
      : [{ Material: 'No material has pack sizes yet.' }]
  );
  packs['!cols'] = [{ wch: 30 }, { wch: 18 }, { wch: 16 }, { wch: 10 }];

  const help = XLSX.utils.aoa_to_sheet(INSTRUCTIONS);
  help['!cols'] = [{ wch: 110 }];

  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, items, SHEET_NAME);
  XLSX.utils.book_append_sheet(book, packs, 'Pack sizes');
  XLSX.utils.book_append_sheet(book, help, 'How to fill');
  XLSX.writeFile(book, TEMPLATE_FILE);
};

const blank = (v) => v === undefined || v === null || String(v).trim() === '';

// a number from a cell ('1,250.50' too); NaN when it isn't one
const toNumber = (v) => {
  if (typeof v === 'number') return v;
  const n = Number(String(v).replace(/,/g, '').trim());
  return String(v).trim() === '' ? NaN : n;
};

const pad = (n) => String(n).padStart(2, '0');
// the form keeps dates as the datetime-local text: 2027-03-31T18:00
const toLocalInput = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

const readDate = (v) => {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  const text = String(v).trim();
  // 2027-03-31, 2027-03-31 18:00, 2027-03-31T18:00
  const m = text.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?$/
  );
  if (m) {
    const d = new Date(
      +m[1],
      +m[2] - 1,
      +m[3],
      m[4] ? +m[4] : 23,
      m[5] ? +m[5] : 59
    );
    return d.getMonth() === +m[2] - 1 ? d : null;
  }
  // 31/03/2027 (day first)
  const dm = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dm) {
    const d = new Date(+dm[3], +dm[2] - 1, +dm[1], 23, 59);
    return d.getMonth() === +dm[2] - 1 ? d : null;
  }
  return null;
};

/*
  -> { items, errors: ['Row 4 (Flour): ...'], filled } — items in the form's shape, in sheet order.
  destination: the receiving branch id, for its pack sizes.
*/
export const readPurchaseSheet = async (
  file,
  materials,
  destination = null
) => {
  const book = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const sheet = book.Sheets[SHEET_NAME] || book.Sheets[book.SheetNames[0]];
  if (!sheet)
    return { items: [], errors: ['The file has no sheets.'], filled: 0 };

  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  const headings = Object.keys(rows[0] || {});
  const missing = ['Material_ID', 'Quantity', 'Total_Cost'].filter(
    (h) => !headings.includes(h)
  );
  if (rows.length === 0 || missing.length > 0) {
    return {
      items: [],
      errors: [
        `This is not the purchase template${missing.length ? ` (no ${missing.join(', ')} column)` : ''}. Download the template and fill that.`,
      ],
      filled: 0,
    };
  }

  const byId = new Map((materials || []).map((m) => [String(m._id), m]));
  const items = [];
  const errors = [];
  let filled = 0;

  rows.forEach((row, i) => {
    const line = i + 2; // row 1 holds the headings
    const fields = [
      'Pack',
      'Packs_Bought',
      'Quantity',
      'Total_Cost',
      'Brand',
      'Expiry_Date',
    ];
    if (fields.every((f) => blank(row[f]))) return; // not bought
    filled += 1;

    const material = byId.get(String(row.Material_ID).trim());
    const label = `Row ${line}${row.Material ? ` (${row.Material})` : ''}`;
    if (!material) {
      errors.push(
        `${label}: the material is not found. Keep Material_ID as it was in the template.`
      );
      return;
    }

    const problems = [];
    const unit = unitName(material);
    let pack = null;
    let packCount = null;
    let quantity = toNumber(row.Quantity);

    if (!blank(row.Pack)) {
      const name = String(row.Pack).trim().toLowerCase();
      pack =
        activePacks(material, destination).find(
          (p) => String(p.name).trim().toLowerCase() === name
        ) || null;
      if (!pack) {
        const names = activePacks(material, destination).map((p) => p.name);
        problems.push(
          names.length
            ? `pack "${row.Pack}" is not one of its pack sizes (${names.join(', ')})`
            : `it has no pack sizes${destination ? ' at this branch' : ''}; leave Pack empty`
        );
      } else {
        packCount = toNumber(row.Packs_Bought);
        if (!(packCount > 0))
          problems.push(`enter how many ${pack.name} in Packs_Bought`);
        else quantity = packCount * pack.quantity;
      }
    } else if (!blank(row.Packs_Bought)) {
      problems.push('Packs_Bought needs the Pack it is counted in');
    }

    if (blank(row.Pack) && !(quantity > 0))
      problems.push(
        `Quantity must be a number above 0 (in ${unit || 'its unit'})`
      );
    const totalCost = toNumber(row.Total_Cost);
    if (!(totalCost > 0)) problems.push('Total_Cost must be a number above 0');

    let expiryDate = null;
    if (!blank(row.Expiry_Date)) {
      const d = readDate(row.Expiry_Date);
      if (!d) problems.push('Expiry_Date is not a date (use 2027-03-31)');
      else if (d.getTime() <= Date.now())
        problems.push('Expiry_Date has passed');
      else expiryDate = toLocalInput(d);
    }
    const brand = blank(row.Brand) ? null : String(row.Brand).trim();
    if (brand && brand.length > 100) problems.push('Brand is too long');

    if (problems.length) {
      errors.push(`${label}: ${problems.join('; ')}.`);
      return;
    }

    items.push({
      materialId: material._id,
      name: material.name,
      unitOfMeasurement: unit,
      quantity: Number(quantity),
      totalCost: Number(totalCost),
      brand,
      expiryDate,
      packId: pack ? pack._id : null,
      packCount: pack ? Number(packCount) : null,
      packName: pack ? pack.name : null,
      packQuantity: pack ? pack.quantity : null,
      packs: material.packs || [],
    });
  });

  if (filled === 0) {
    errors.push(
      'No row is filled. Enter Quantity and Total_Cost on the rows you bought.'
    );
  }
  return { items, errors, filled };
};

// a scanned code -> { material, pack } (pack: the box scanned, when it is a pack barcode)
export const findByBarcode = (materials, code, destination = null) => {
  const c = String(code || '').trim();
  if (!c) return null;
  const material = (materials || []).find((m) => m.barcode === c);
  if (material) return { material, pack: null };
  for (const m of materials || []) {
    const pack = activePacks(m, destination).find((p) => p.barcode === c);
    if (pack) return { material: m, pack };
  }
  return null;
};
