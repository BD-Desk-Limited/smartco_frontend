'use client';

// Conversions (production): making prepared materials at a branch. Branch managers record them.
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
      // the table: each wrong row [{ index, message }]
      rows: payload?.rows || null,
    };
  } catch (error) {
    console.error('Conversion request failed:', error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// -> [{ _id, name, unit, shelfLifeMinutes }]: the prepared materials that can be made
export const fetchPreparedMaterialsService = () =>
  request('GET', '/conversions/prepared');

// -> { material: { _id, name, unit, shelfLifeMinutes }, quantity, expiryDate,
//      inputs: [{ material: { _id, name, unit, isGroup }, recipeQuantity, inStock }] }
export const fetchConversionRecipeService = ({ material, branch, quantity }) =>
  request(
    'GET',
    `/conversions/recipe?material=${material}&branch=${branch}&quantity=${encodeURIComponent(quantity)}`
  );

// { branch, material, quantity, inputs: [{ material, quantity }], expiryDate, note }
export const recordConversionService = (body) =>
  request('POST', '/conversions', body);

// several from one table: { branch, rows: [{ material, quantity, inputs, expiryDate, note,
// wasteNote }] }. Any wrong row: nothing is saved, and `rows` says which and why
export const recordConversionsService = (body) =>
  request('POST', '/conversions/batch', body);

// -> the latest conversions at the user's branches (production staff: their own).
// from / to: YYYY-MM-DD days they were recorded on
export const fetchConversionsService = ({
  branch,
  limit = 30,
  from,
  to,
} = {}) =>
  request(
    'GET',
    `/conversions?limit=${limit}${branch ? `&branch=${branch}` : ''}${from ? `&from=${from}` : ''}${to ? `&to=${to}` : ''}`
  );

// a waiting conversion signed off by a branch manager: its stock moves now
export const approveConversionService = (id) =>
  request('POST', `/conversions/${id}/approve`);

// sent back for review, with the reason; nothing moves
export const rejectConversionService = (id, note) =>
  request('POST', `/conversions/${id}/reject`, { note });

// what this person made that expires soon or has expired and still has stock (the production
// station's alerts), soonest first
// -> [{ _id, material: { _id, name, unit }, branch, batchNumber, balance, quantity, expiryDate,
//      stage: 'soon' | 'expired', when, seen }]
export const fetchMyExpiringBatchesService = (branch) =>
  request('GET', `/conversions/expiring${branch ? `?branch=${branch}` : ''}`);

// "Ok" on an expiry alert: hides that stage (soon / expired) for the maker
export const markExpirySeenService = (id, stage) =>
  request('POST', `/conversions/${id}/expiry-seen`, { stage });
