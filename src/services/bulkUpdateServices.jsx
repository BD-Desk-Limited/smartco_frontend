'use client';

// Bulk updates from a spreadsheet (materials, products): Backend_Smartco Routes/bulkUpdateRoutes.js
const API = process.env.NEXT_PUBLIC_API_URL;

const request = async (method, path, body) => {
  try {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionStorage.getItem('token')}`,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data, message: payload.message };
    return {
      error: payload?.message || 'Something went wrong, please try again',
    };
  } catch {
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

export const fetchBulkSheetService = (kind, ids) =>
  request('POST', `/bulk-updates/${kind}/sheet`, { ids });

export const checkBulkUpdateService = (kind, rows, apply, file) =>
  request('POST', `/bulk-updates/${kind}`, { rows, apply, file });

export const fetchBulkHistoryService = (kind) =>
  request('GET', `/bulk-updates/${kind}/history`);

// imports of new records (customers, suppliers): check, then (apply) add.
// branch: customers only, where the rows with no Branch go
export const checkImportService = (kind, rows, apply, file, branch) =>
  request('POST', `/bulk-updates/imports/${kind}`, {
    rows,
    apply,
    file,
    ...(branch ? { branch } : {}),
  });

export const fetchImportHistoryService = (kind) =>
  request('GET', `/bulk-updates/imports/${kind}/history`);
