'use client';

/*
  The bulk update spreadsheets (materials, products): made from what the server sends
  (Backend_Smartco utilities/bulkUpdate.js, "sheet") and read back for its check.
    - the first tab holds a row per item, filled in with what it is now. Two hidden, locked
      columns keep the item's SmartCo ID and what every column said when the file was made, so the
      check can tell what was changed in the file from what was changed in SmartCo since.
    - only the cells that may be changed are open; locked ones are grey, with a note saying why.
    - dropdowns from a hidden "Lists" tab; "How to fill" explains the columns.
  ExcelJS is loaded only when a sheet is made.
*/
import * as XLSX from 'xlsx';
import {
  colName,
  headerStyle,
  PROTECT,
  PALE,
} from '@/utilities/uploadTemplates';

const GREY = 'FFE5E7EB';

export const buildBulkSheet = async (data) => {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SmartCo';
  wb.created = new Date();
  const columns = [
    {
      header: data.idHeader,
      width: 26,
      hidden: true,
      note: 'Keep: which item this row is.',
    },
    {
      header: data.originalHeader,
      width: 20,
      hidden: true,
      note: 'Keep: what the row said when the file was made.',
    },
    ...data.columns,
  ];
  const last = data.rows.length + 1;

  const ws = wb.addWorksheet(data.sheet, {
    views: [{ state: 'frozen', ySplit: 1, xSplit: 3 }],
  });
  columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = c.width || 18;
    if (c.hidden) col.hidden = true;
    const cell = ws.getCell(1, i + 1);
    cell.value = c.header;
    headerStyle(cell);
    if (c.note)
      cell.note = { texts: [{ text: c.note }], margins: { insetmode: 'auto' } };
  });
  ws.getRow(1).height = 20;

  data.rows.forEach((row, r) => {
    columns.forEach((c, i) => {
      const cell = ws.getCell(r + 2, i + 1);
      const value = row.cells[c.header];
      cell.value =
        value === undefined || value === null
          ? ''
          : c.text
            ? String(value)
            : value;
      if (c.text) cell.numFmt = '@';
      if (c.hidden) return;
      const why = row.locked?.[c.header];
      if (why) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: GREY },
        };
        cell.note = {
          texts: [{ text: `Locked: ${why}` }],
          margins: { insetmode: 'auto' },
        };
      } else {
        cell.protection = { locked: false };
      }
    });
  });

  // the dropdowns and number checks
  const lists = wb.addWorksheet('Lists', { state: 'hidden' });
  let listCol = 0;
  columns.forEach((c, i) => {
    if (c.hidden || last < 2) return;
    const range = `${colName(i + 1)}2:${colName(i + 1)}${last}`;
    if (c.list?.length) {
      listCol += 1;
      const lc = colName(listCol);
      lists.getCell(1, listCol).value = c.header;
      c.list.forEach((v, j) => (lists.getCell(j + 2, listCol).value = v));
      ws.dataValidations.add(range, {
        type: 'list',
        allowBlank: true,
        formulae: [`Lists!$${lc}$2:$${lc}$${c.list.length + 1}`],
        showErrorMessage: true,
        errorStyle: c.strict ? 'stop' : 'warning',
        errorTitle: c.header,
        error: c.strict
          ? 'Pick one from the list.'
          : 'This is not in your list yet. Choose Yes to keep it: it is created when you save.',
      });
    } else if (c.number) {
      ws.dataValidations.add(range, {
        type: 'decimal',
        operator: 'greaterThanOrEqual',
        allowBlank: true,
        formulae: [0],
        showErrorMessage: true,
        errorStyle: 'stop',
        errorTitle: c.header,
        error: 'Give a number, 0 or more.',
      });
    }
  });
  ws.autoFilter = {
    from: { row: 1, column: 3 },
    to: { row: last, column: columns.length },
  };

  const how = wb.addWorksheet('How to fill');
  how.getColumn(1).width = 26;
  how.getColumn(2).width = 90;
  how.getCell('A1').value = `${data.title}: how to fill this file`;
  how.getCell('A1').font = { bold: true, size: 14 };
  const lines = [
    ...(data.help || []),
    `Do not add rows or change the hidden columns. Upload the file on the same page. Made on ${new Date().toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}: if something is changed in SmartCo after that, the check tells you.`,
  ];
  lines.forEach((t, i) => {
    const cell = how.getCell(`A${2 + i}`);
    cell.value = `• ${t}`;
    how.mergeCells(`A${2 + i}:B${2 + i}`);
    cell.alignment = { wrapText: true, vertical: 'top' };
    how.getRow(2 + i).height = 30;
  });
  let r = lines.length + 3;
  headerStyle(how.getCell(r, 1));
  headerStyle(how.getCell(r, 2));
  how.getCell(r, 1).value = 'Column';
  how.getCell(r, 2).value = 'What it is';
  data.columns.forEach((c) => {
    r += 1;
    how.getCell(r, 1).value = c.header;
    how.getCell(r, 1).font = { bold: true };
    how.getCell(r, 2).value = c.note;
    how.getCell(r, 2).alignment = { wrapText: true, vertical: 'top' };
    how.getCell(r, 2).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: PALE },
    };
  });

  await ws.protect('', { ...PROTECT, autoFilter: true, deleteRows: false });
  await lists.protect('', PROTECT);
  await how.protect('', PROTECT);
  wb.views = [{ activeTab: 0, firstSheet: 0 }];
  return wb.xlsx.writeBuffer();
};

export const downloadBulkSheet = async (data) => {
  const buffer = await buildBulkSheet(data);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${data.file}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// the first tab's rows, by their column names: [{ row, cells }]
export const readBulkSheet = async (file) => {
  const book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const sheet = book.Sheets[book.SheetNames[0]];
  return XLSX.utils
    .sheet_to_json(sheet, { defval: '' })
    .map((cells, i) => ({ row: i + 2, cells }));
};
