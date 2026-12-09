// Barcodes on products and materials: the same rule as the server (Backend utilities/barcode.js).
// Printable characters, no spaces, up to 64.
export const BARCODE_PATTERN = /^[\x21-\x7E]{1,64}$/;

// text or a number (Excel gives numbers for numeric cells) -> trimmed text; '' = none
export const cleanBarcode = (value) =>
  typeof value === 'string' || typeof value === 'number'
    ? String(value).trim()
    : '';

// -> the problem with a barcode, or null ('' is fine: no barcode)
export const barcodeProblem = (barcode) =>
  barcode && !BARCODE_PATTERN.test(barcode)
    ? 'Barcode: letters, numbers and symbols only, no spaces, up to 64 characters'
    : null;
