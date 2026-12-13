'use client';

/*
  Cash pickups and cash-ups: cash lifted from a till drawer, and the drawer counted at the end of a
  shift (or day). Signed by both sides, each on their own device: the cashier at the till, a manager
  (or a finance admin) in their own app. The plan's cash_reconciliation.
*/
const API = process.env.NEXT_PUBLIC_API_URL;

const request = async (method, path, body) => {
  try {
    const response = await fetch(`${API}/cash-pickups${path}`, {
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
      code: payload?.code,
      status: response.status,
    };
  } catch {
    return {
      error: 'Network error, please check your connection and try again',
      offline: true,
    };
  }
};

/* the till (the cashier) */

// -> { pickups, attention (requests and disputes waiting for this cashier), waiting }
export const fetchMyCashPickupsService = (branch) =>
  request('GET', `/mine?branch=${encodeURIComponent(branch)}`);

// kind 'pickup': cash handed over now; 'cashup': the drawer counted (blind)
export const recordCashPickupService = ({ branch, kind, amount, note }) =>
  request('POST', '/', { branch, kind, amount, note });

// answers a manager's request with what was handed over
export const answerCashPickupService = (id, { amount, note }) =>
  request('POST', `/${id}/record`, { amount, note });

// the manager counted differently: the cashier accepts their count
export const agreeCashPickupService = (id, note) =>
  request('POST', `/${id}/agree`, { note });

export const withdrawCashPickupService = (id, note) =>
  request('POST', `/${id}/withdraw`, { note });

/* the manager side */

// { branchIds, from, to, status, cashier } -> { pickups, branches, cashiers, totals }
export const listCashPickupsService = (body) => request('POST', '/list', body);

// who can be asked for cash at a branch -> [{ _id, name, role, shift }]
export const fetchCashiersService = (branch) =>
  request('GET', `/cashiers?branch=${encodeURIComponent(branch)}`);

// one, with (a cash-up waiting) `preview`: what the drawer should hold before the float
export const fetchCashPickupService = (id) => request('GET', `/${id}`);

// kind 'pickup' (cash handed over) or 'cashup' (the cashier counts their drawer blind)
export const requestCashPickupService = ({
  branch,
  cashier,
  kind = 'pickup',
  amount,
  note,
}) => request('POST', '/request', { branch, cashier, kind, amount, note });

// the manager counts a drawer now (no cash moves), with the float it started with
export const spotCheckService = ({ branch, cashier, amount, float, note }) =>
  request('POST', '/spot-check', { branch, cashier, amount, float, note });

// what a cashier's drawer should hold right now (float not included)
export const fetchDrawerNowService = (branch, cashier) =>
  request(
    'GET',
    `/drawer/now?branch=${encodeURIComponent(branch)}&cashier=${encodeURIComponent(cashier)}`
  );

// { branchIds, day } -> { day, isToday, people, totals }: every drawer on a day
export const fetchDrawersService = (body) => request('POST', '/drawer', body);

// the manager's own count (a cash-up: with the float the drawer started with)
export const confirmCashPickupService = (id, { amount, float, note }) =>
  request('POST', `/${id}/confirm`, { amount, float, note });

export const settleCashPickupService = (id, { amount, note }) =>
  request('POST', `/${id}/settle`, { amount, note });

export const cancelCashPickupService = (id, note) =>
  request('POST', `/${id}/cancel`, { note });
