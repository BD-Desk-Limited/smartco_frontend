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

// -> the latest conversions at the user's branches
export const fetchConversionsService = ({ branch, limit = 30 } = {}) =>
  request(
    'GET',
    `/conversions?limit=${limit}${branch ? `&branch=${branch}` : ''}`
  );

// a waiting conversion signed off by a branch manager: its stock moves now
export const approveConversionService = (id) =>
  request('POST', `/conversions/${id}/approve`);

// sent back for review, with the reason; nothing moves
export const rejectConversionService = (id, note) =>
  request('POST', `/conversions/${id}/reject`, { note });
