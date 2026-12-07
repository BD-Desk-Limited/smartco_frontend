'use client';

// Waste entries: stock lost outside production (expired, spoiled, damaged, theft / missing, other).
// Sales point staff record it (waits for a manager's approval); branch managers record (approved at
// once) and approve or reject staff's.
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
    console.error('Waste request failed:', error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// -> { materials: [{ _id, name, unit, prepared }], reasons: [{ value, label }] }
export const fetchWasteOptionsService = () => request('GET', '/waste/options');

// { branch, material, quantity, reason, note } -> { _id, status } and a message
export const recordWasteService = (body) => request('POST', '/waste', body);

// -> the latest entries (staff: their own; managers: their branches), with canReview.
// from / to: YYYY-MM-DD days they were recorded on
export const fetchWasteEntriesService = ({
  branch,
  status,
  limit = 30,
  from,
  to,
} = {}) =>
  request(
    'GET',
    `/waste?limit=${limit}${branch ? `&branch=${branch}` : ''}${status ? `&status=${status}` : ''}${from ? `&from=${from}` : ''}${to ? `&to=${to}` : ''}`
  );

export const approveWasteService = (id) =>
  request('POST', `/waste/${id}/approve`);

export const rejectWasteService = (id, note) =>
  request('POST', `/waste/${id}/reject`, { note });
