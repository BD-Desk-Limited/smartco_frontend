'use client';

/*
  The bulk upload templates (branches, users, materials), made when the admin downloads one, so the
  dropdowns and the "already there" lists are the company's own, as they are today. They replace
  the fixed files that used to be in public/documents.

  What the uploads need, and so what must not change here:
    - the file name holds smartco_branch_upload_sheet / smartco_users_upload_sheet /
      smartco_materials_upload_sheet (the uploads refuse other files);
    - the sheet to fill is the FIRST sheet, with the column names in row 1 exactly as below.

  Each workbook: the sheet to fill (header locked, frozen, a note on each header; the columns
  below it open), "How to fill" (what each column needs), "Already there" (what the company has),
  and a hidden "Lists" sheet the dropdowns read. Sheets are protected without a password, so
  someone who really needs to can unprotect them from the Review tab.

  ExcelJS is loaded only when a template is downloaded.
*/
import { fetchUploadTemplateDataService } from '@/services/uploadTemplateServices';

const LAST_ROW = 1000; // dropdowns and checks run to this row
const BLUE = 'FF1E3A8A';
const PALE = 'FFE8EEF9';

// every half hour, as the branch upload reads it: "08:00 AM"
const TIMES = Array.from({ length: 48 }, (_, i) => {
  const h = Math.floor(i / 2);
  const hour = String(h % 12 || 12).padStart(2, '0');
  return `${hour}:${i % 2 ? '30' : '00'} ${h < 12 ? 'AM' : 'PM'}`;
});

const strict = (values, title, message) => ({
  values,
  strict: true,
  title,
  message,
});
const loose = (values, title, message) => ({
  values,
  strict: false,
  title,
  message,
});

const TEMPLATES = {
  branches: (d) => ({
    file: 'smartco_branch_upload_sheet',
    sheet: 'Branches',
    intro:
      'Fill one row for each new branch on the "Branches" sheet, then upload this file on the Bulk Upload Branches page.',
    columns: [
      {
        key: 'Branch_Name',
        width: 24,
        note: 'Required. A name you do not already use (see "Already there").',
      },
      {
        key: 'Branch_Id',
        width: 14,
        text: true,
        note: 'Required. Your own short code for the branch, for example BR-001.',
      },
      { key: 'Email', width: 28, note: 'Required. The branch email address.' },
      {
        key: 'Phone_Number',
        width: 18,
        text: true,
        note: 'Required. The branch phone number, for example 08012345678.',
      },
      {
        key: 'Band',
        width: 16,
        note: 'Required. The price band the branch sells at. Pick one you have, or type a new name.',
        list: loose(
          d.bands,
          'Price band',
          'This is not one of your price bands yet. Choose Yes to add it as a new band.'
        ),
      },
      { key: 'Address', width: 36, note: 'Required. The branch address.' },
      {
        key: 'Tax_Band',
        width: 22,
        note: 'Required. Pick one of your tax bands, or type a new name to create it.',
        list: loose(
          d.taxBands.map((t) => t.name),
          'Tax band',
          'This is not one of your tax bands yet. Choose Yes to create it with the rate you give in Tax_Rate.'
        ),
      },
      {
        key: 'Tax_Rate',
        width: 10,
        note: 'The tax rate as a number, for example 7.5 for 7.5%. For a tax band you already have, give its rate today (see "How to fill").',
        number: {
          min: 0,
          max: 100,
          message: 'Give the rate as a number from 0 to 100, for example 7.5.',
        },
      },
      {
        key: 'Opening_Hour',
        width: 14,
        text: true,
        note: 'The time the branch opens. Pick from the list, for example 08:00 AM.',
        list: strict(
          TIMES,
          'Opening time',
          'Pick a time from the list, for example 08:00 AM.'
        ),
      },
      {
        key: 'Closing_Hour',
        width: 14,
        text: true,
        note: 'The time the branch closes. Pick from the list, for example 08:00 PM.',
        list: strict(
          TIMES,
          'Closing time',
          'Pick a time from the list, for example 08:00 PM.'
        ),
      },
    ],
    example: [
      'ikeja',
      'BR-010',
      'ikeja@yourbusiness.com',
      '08012345678',
      d.bands[0] || 'band a',
      '12 Allen Avenue, Ikeja',
      d.taxBands[0]?.name || 'vat',
      d.taxBands[0]?.rate ?? 7.5,
      '08:00 AM',
      '08:00 PM',
    ],
    extra: d.taxBands.length
      ? {
          title: 'Your tax bands and their rates today',
          head: ['Tax band', 'Rate (%)'],
          rows: d.taxBands.map((t) => [t.name, t.rate ?? '']),
        }
      : null,
    existing: {
      title: 'Branches you already have',
      head: ['Branch name', 'Branch ID', 'Price band', 'Tax band'],
      rows: d.existing.map((b) => [b.name, b.branchId, b.band, b.taxBand]),
    },
  }),

  users: (d) => ({
    file: 'smartco_users_upload_sheet',
    sheet: 'Users',
    intro:
      'Fill one row for each new staff member on the "Users" sheet, then upload this file on the Bulk Users Upload page.',
    columns: [
      {
        key: 'Staff_ID',
        width: 14,
        text: true,
        note: 'Required. Your own staff number, for example ST-010. It must not be used already (see "Already there").',
      },
      {
        key: 'Full_Name',
        width: 26,
        note: 'Required. First name and surname.',
      },
      {
        key: 'Email',
        width: 28,
        note: 'Required. Each person needs their own email address.',
      },
      {
        key: 'Role',
        width: 12,
        note: 'Required. seller (works the till) or manager. Pick from the list.',
        list: strict(d.roles, 'Role', 'Pick seller or manager from the list.'),
      },
      {
        key: 'Branches',
        width: 30,
        note: 'Required. The branch they work at. For more than one, type the names with commas between them, for example: agege, ikeja',
        list: loose(
          d.branches,
          'Branches',
          'For more than one branch, type the names with commas between them, then choose Yes. Each name must be a branch you have.'
        ),
      },
      {
        key: 'Phone_Number',
        width: 18,
        text: true,
        note: 'Their phone number, for example 08012345678. Each person needs their own.',
      },
    ],
    example: [
      'ST-010',
      'Ada Obi',
      'ada@yourbusiness.com',
      'seller',
      d.branches.slice(0, 2).join(', ') || 'agege',
      '08012345678',
    ],
    extra: d.branches.length
      ? {
          title: 'Your branches',
          head: ['Branch name'],
          rows: d.branches.map((b) => [b]),
        }
      : null,
    existing: {
      title: 'Staff you already have',
      head: ['Staff ID', 'Full name', 'Role'],
      rows: d.existing.map((u) => [u.staffId, u.fullName, u.role]),
    },
  }),

  materials: (d) => ({
    file: 'smartco_materials_upload_sheet',
    sheet: 'Materials',
    intro:
      'Fill one row for each new material on the "Materials" sheet, then upload this file on the Bulk Upload Materials page.',
    columns: [
      {
        key: 'Material_Name',
        width: 26,
        note: 'Required. A name you do not already use (see "Already there").',
      },
      {
        key: 'Type',
        width: 14,
        note: 'Required. raw-material (goes into what you make) or packaging (boxes, bags, cups). Pick from the list.',
        list: strict(
          d.types,
          'Type',
          'Pick raw-material or packaging from the list.'
        ),
      },
      {
        key: 'Category',
        width: 20,
        note: 'Required. Pick one of your categories, or type a new one to create it.',
        list: loose(
          d.categories,
          'Category',
          'This is not one of your categories yet. Choose Yes to add it as new.'
        ),
      },
      {
        key: 'Unit_of_measurement',
        width: 20,
        note: 'Required. How you count it, for example kg or pcs. Pick one of yours, or type a new one to create it.',
        list: loose(
          d.units,
          'Unit',
          'This is not one of your units yet. Choose Yes to add it as new.'
        ),
      },
      { key: 'Description', width: 34, note: 'Required. A short description.' },
      {
        key: 'Barcode',
        width: 18,
        text: true,
        note: 'Optional. The barcode on the pack, if it has one. Each barcode can belong to one material only.',
      },
    ],
    example: [
      'Flour',
      'raw-material',
      d.categories[0] || 'powder',
      d.units[0] || 'kg',
      'Plain baking flour',
      '',
    ],
    extra: null,
    existing: {
      title: 'Materials you already have',
      head: ['Material', 'Type', 'Category', 'Unit', 'Barcode'],
      rows: d.existing.map((m) => [
        m.name,
        m.type,
        m.category,
        m.unit,
        m.barcode,
      ]),
    },
  }),

  // imports (Backend_Smartco controllers/bulkUpdate/*Import.js): the column names are what the
  // server reads, and the file name is not checked
  customers: (d) => ({
    file: 'smartco_customers_import',
    sheet: 'Customers',
    anyFileName: true,
    intro:
      'Fill one row for each customer on the "Customers" sheet, then upload this file with "Import customers" on the My Customers page. Up to 2000 rows in a file.',
    columns: [
      { key: 'Name', width: 26, note: "Required. The customer's name." },
      {
        key: 'Phone',
        width: 18,
        text: true,
        note: 'A phone or an email is required. + and the country code, then the number without its first 0, for example +2348012345678.',
      },
      {
        key: 'Email',
        width: 28,
        note: 'A phone or an email is required.',
      },
      {
        key: 'Branch',
        width: 20,
        note: 'Optional. The branch they belong to. Leave it empty for the branch you choose when you upload.',
        list: strict(d.branches, 'Branch', 'Pick one of your branches.'),
      },
      ...(d.groupsOn
        ? [
            {
              key: 'Groups',
              width: 30,
              note: 'Optional. The customer groups to put them in. For more than one, type the names with commas between them.',
              list: loose(
                d.groups,
                'Groups',
                'For more than one group, type the names with commas between them, then choose Yes. Each must be a group you can add customers to.'
              ),
            },
          ]
        : []),
    ],
    example: [
      'Ada Obi',
      '+2348012345678',
      'ada@example.com',
      '',
      ...(d.groupsOn ? [d.groups[0] || ''] : []),
    ],
    extra: null,
    existing: {
      title: 'Customers you already have',
      head: ['Note'],
      rows: [
        [
          'They are not listed here, to keep their details private. When you upload, anyone whose phone or email is already a customer is skipped and listed.',
        ],
      ],
    },
  }),

  suppliers: (d) => ({
    file: 'smartco_suppliers_import',
    sheet: 'Suppliers',
    anyFileName: true,
    intro:
      'Fill one row for each supplier on the "Suppliers" sheet, then upload this file with "Import suppliers" on the Suppliers page. Up to 2000 rows in a file.',
    columns: [
      { key: 'Name', width: 26, note: 'Required. The name you know them by.' },
      {
        key: 'Email',
        width: 28,
        note: 'Required. One email for each supplier. An email that already belongs to one of your suppliers is skipped (see "Already there").',
      },
      {
        key: 'Phone',
        width: 18,
        text: true,
        note: 'Required. + and the country code, then the number without its first 0, for example +2348012345678.',
      },
      { key: 'Address', width: 30, note: 'Required.' },
      { key: 'Contact person', width: 22, note: 'Optional.' },
      { key: 'Notes', width: 30, note: 'Optional.' },
    ],
    example: [
      'Fresh Farms Ltd',
      'orders@freshfarms.com',
      '+2348012345678',
      '12 Market Road, Ikeja',
      'Tolu',
      '',
    ],
    extra: null,
    existing: {
      title: 'Suppliers you already have',
      head: ['Name', 'Email'],
      rows: d.existing.map((x) => [x.name, x.email]),
    },
  }),
};

const colName = (n) => {
  let s = '';
  for (let i = n; i > 0; i = Math.floor((i - 1) / 26))
    s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
};

const headerStyle = (cell) => {
  cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE } };
  cell.alignment = { vertical: 'middle' };
  cell.protection = { locked: true };
};

const PROTECT = {
  selectLockedCells: true,
  selectUnlockedCells: true,
  formatColumns: true,
  formatRows: true,
  deleteRows: true,
};

// a small table: a bold title, a header row, then the rows
const addTable = (ws, startRow, { title, head, rows }, empty) => {
  let r = startRow;
  ws.getCell(r, 1).value = title;
  ws.getCell(r, 1).font = { bold: true, size: 12 };
  r += 1;
  head.forEach((h, i) => {
    ws.getCell(r, i + 1).value = h;
    headerStyle(ws.getCell(r, i + 1));
  });
  r += 1;
  if (!rows.length) {
    ws.getCell(r, 1).value = empty;
    ws.getCell(r, 1).font = { italic: true, color: { argb: 'FF6B7280' } };
    return r + 2;
  }
  rows.forEach((row) => {
    row.forEach((v, i) => (ws.getCell(r, i + 1).value = v));
    r += 1;
  });
  return r + 1;
};

const build = async (spec) => {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SmartCo';
  wb.created = new Date();

  // 1. the sheet to fill: it must stay first
  const ws = wb.addWorksheet(spec.sheet, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  ws.columns = spec.columns.map((c) => ({
    key: c.key,
    width: c.width,
    style: {
      protection: { locked: false },
      ...(c.text ? { numFmt: '@' } : {}),
    },
  }));
  const header = ws.getRow(1);
  spec.columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.key;
    headerStyle(cell);
    cell.note = { texts: [{ text: c.note }], margins: { insetmode: 'auto' } };
  });
  header.height = 20;

  // 2. the lists the dropdowns read (hidden)
  const lists = wb.addWorksheet('Lists', { state: 'hidden' });
  let listCol = 0;
  spec.columns.forEach((c, i) => {
    const col = colName(i + 1);
    const range = `${col}2:${col}${LAST_ROW}`;
    if (c.list && c.list.values.length) {
      listCol += 1;
      const lc = colName(listCol);
      lists.getCell(1, listCol).value = c.key;
      c.list.values.forEach(
        (v, j) => (lists.getCell(j + 2, listCol).value = v)
      );
      ws.dataValidations.add(range, {
        type: 'list',
        allowBlank: true,
        formulae: [`Lists!$${lc}$2:$${lc}$${c.list.values.length + 1}`],
        showErrorMessage: true,
        errorStyle: c.list.strict ? 'stop' : 'warning',
        errorTitle: c.list.title,
        error: c.list.message,
        showInputMessage: true,
        promptTitle: c.key,
        prompt: c.note.slice(0, 250),
      });
    } else if (c.number) {
      ws.dataValidations.add(range, {
        type: 'decimal',
        operator: 'between',
        allowBlank: true,
        formulae: [c.number.min, c.number.max],
        showErrorMessage: true,
        errorStyle: 'stop',
        errorTitle: c.key,
        error: c.number.message,
        showInputMessage: true,
        promptTitle: c.key,
        prompt: c.note.slice(0, 250),
      });
    }
  });

  // 3. how to fill it
  const how = wb.addWorksheet('How to fill');
  how.getColumn(1).width = 24;
  how.getColumn(2).width = 90;
  how.getCell('A1').value = 'How to fill this template';
  how.getCell('A1').font = { bold: true, size: 14 };
  how.getCell('A2').value = spec.intro;
  how.mergeCells('A2:B2');
  [
    spec.anyFileName
      ? `Do not rename, move or delete the "${spec.sheet}" sheet or its column names in row 1. The upload reads them.`
      : `Do not rename, move or delete the "${spec.sheet}" sheet or its column names in row 1, and keep "${spec.file}" in the file name. The upload checks for them.`,
    'Columns with a dropdown: click the cell and use the arrow. Where a new value is allowed, type it and choose Yes when Excel asks.',
    'Leave no empty rows between your rows. You will see every row, with any problems, before anything is saved.',
    `This template was made for you on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. If you add things in SmartCo after that, download a new one.`,
  ].forEach((t, i) => {
    const cell = how.getCell(`A${3 + i}`);
    cell.value = `• ${t}`;
    how.mergeCells(`A${3 + i}:B${3 + i}`);
    cell.alignment = { wrapText: true, vertical: 'top' };
    how.getRow(3 + i).height = 30;
  });
  let r = 8;
  how.getCell(r, 1).value = 'Column';
  how.getCell(r, 2).value = 'What to put in it';
  headerStyle(how.getCell(r, 1));
  headerStyle(how.getCell(r, 2));
  spec.columns.forEach((c) => {
    r += 1;
    how.getCell(r, 1).value = c.key;
    how.getCell(r, 1).font = { bold: true };
    how.getCell(r, 2).value = c.note;
    how.getCell(r, 2).alignment = { wrapText: true, vertical: 'top' };
  });
  r += 2;
  how.getCell(r, 1).value = 'An example row';
  how.getCell(r, 1).font = { bold: true, size: 12 };
  spec.columns.forEach((c, i) => {
    how.getCell(r + 1 + i, 1).value = c.key;
    how.getCell(r + 1 + i, 2).value =
      spec.example[i] === '' ? '(left empty)' : spec.example[i];
    how.getCell(r + 1 + i, 2).alignment = { horizontal: 'left' };
    how.getCell(r + 1 + i, 2).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: PALE },
    };
  });
  r += spec.columns.length + 2;
  if (spec.extra) addTable(how, r, spec.extra, '');

  // 4. what the company already has
  const existing = wb.addWorksheet('Already there');
  spec.existing.head.forEach((_, i) => (existing.getColumn(i + 1).width = 24));
  addTable(existing, 1, spec.existing, 'Nothing yet.');

  await Promise.all(
    [ws, lists, how, existing].map((s) => s.protect('', PROTECT))
  );
  wb.views = [{ activeTab: 0, firstSheet: 0 }];
  return wb.xlsx.writeBuffer();
};

// Fetches the company's lists, builds the template and downloads it. Returns { error } on failure.
export const downloadUploadTemplate = async (kind) => {
  const { data, error } = await fetchUploadTemplateDataService(kind);
  if (error) return { error };
  try {
    const spec = TEMPLATES[kind](data);
    const buffer = await build(spec);
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${spec.file}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return {};
  } catch (e) {
    console.error('upload template:', e);
    return { error: 'The template could not be made. Please try again.' };
  }
};

export { TEMPLATES as _TEMPLATES, build as _build };
// shared with the bulk update sheets (src/utilities/bulkUpdateSheets.jsx)
export { colName, headerStyle, PROTECT, PALE };
