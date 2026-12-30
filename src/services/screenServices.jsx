'use client';

/*
  Branch screens (Premium: 'self_service'; backend controllers/screenController.js).
    The business side (signed-in staff):  /api/screens  codes, who is signed in, sign out
    The kitchen screen itself:            /api/screen   its own token (scr_…), kept on the device
  Each answer: { data, message } | { error, status, code, signedOut }.
*/
const API = process.env.NEXT_PUBLIC_API_URL;
const SCREEN_KEY = 'smartcoScreenToken';

const request = async (method, path, { body, token } = {}) => {
  try {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data, message: payload.message };
    return {
      error:
        payload?.message ||
        (response.status === 429
          ? 'Too many requests. Please wait a moment and try again.'
          : 'Something went wrong, please try again'),
      status: response.status,
      code: payload?.code,
      signedOut: Boolean(payload?.signedOut),
    };
  } catch {
    return {
      error: 'Network error, please check your connection and try again',
      offline: true,
    };
  }
};

const staff = (method, path, body) =>
  request(method, path, { body, token: sessionStorage.getItem('token') });

// ---- the business side

// -> { business, branches: [{ _id, name }], kinds: [{ kind, label, app }], codeMinutes, canMake,
//      screens: [{ _id, branch, branchName, kind, kindLabel, app, name,
//                  status: 'code' | 'expired' | 'signed_in' | 'signed_out', active,
//                  codeExpiresAt, device, signedInAt, lastSeenAt, signedOutAt,
//                  history: [{ kind, at, byName, note }] (newest first) }] }
export const fetchScreensService = (branch) =>
  staff(
    'GET',
    `/screens${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`
  );

// { branch, kind, name? } -> { screen, code, expiresAt, business }
export const createScreenCodeService = (body) =>
  staff('POST', '/screens', body);

export const renameScreenService = (id, name) =>
  staff('PUT', `/screens/${id}`, { name });

// signs a screen out, or cancels a code no device has used
export const signOutScreenService = (id) =>
  staff('POST', `/screens/${id}/sign-out`);

// ---- the till's Kitchen tab: till sales sent to the kitchen screen (kitchen tickets)

// -> { making: [ticket], ready: [ticket], kitchenOn, readyShownMinutes }
//    ticket: { _id, number, name, orderId, status, items: [{ name, quantity, choices }],
//              otherLines, sentAt, readyAt }
export const kitchenTicketsService = (branch) =>
  staff('GET', `/screens/tickets?branch=${encodeURIComponent(branch)}`);

export const ticketHandedOverService = (id) =>
  staff('POST', `/screens/tickets/${encodeURIComponent(id)}/handed-over`);

// ---- the kitchen screen on this device

export const screenToken = () => {
  try {
    return localStorage.getItem(SCREEN_KEY) || '';
  } catch {
    return '';
  }
};
export const setScreenToken = (token) => {
  try {
    if (token) localStorage.setItem(SCREEN_KEY, token);
    else localStorage.removeItem(SCREEN_KEY);
  } catch {
    // storage blocked: the screen stays signed in until the page reloads
  }
};

// { business, code } -> { token, screen }
export const screenSignInService = (business, code) =>
  request('POST', '/screen/sign-in', {
    body: { business, code, app: 'console' },
  });

// the screen checks in -> { screen: { _id, kind, kindLabel, name, business, branch } }
export const screenMeService = () =>
  request('GET', '/screen/me', { token: screenToken() });

export const screenSignOutService = () =>
  request('POST', '/screen/sign-out', { token: screenToken() });

// ---- the kitchen screen's orders (backend controllers/kitchenController.js)

// -> { now: [order], later: [order], ready: [order], serverTime, startLeadMinutes, recallMinutes }
//    order: { _id, orderNumber, channel: 'kiosk' | 'online', name, status,
//             lines: [{ name, quantity, choices: [names], prepMinutes }], otherLines, note,
//             pickupMode, paidAt, startAt, readyBy, readyAt }
export const kitchenOrdersService = () =>
  request('GET', '/screen/kitchen/orders', { token: screenToken() });

// made -> { order }
export const kitchenReadyService = (id) =>
  request('POST', `/screen/kitchen/orders/${encodeURIComponent(id)}/ready`, {
    token: screenToken(),
  });

// a Ready tapped by mistake (within a few minutes) -> { order }
export const kitchenRecallService = (id) =>
  request('POST', `/screen/kitchen/orders/${encodeURIComponent(id)}/recall`, {
    token: screenToken(),
  });
