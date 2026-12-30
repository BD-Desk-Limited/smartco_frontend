'use client';

/*
  The Chatbox: a business's complaints to SmartCo care (Backend internals/controllers/support.js,
  /api/support). Three ways in:
    signed in:  supportClient({ kind: 'user' })            the console's login (admins, managers)
    a link:     supportClient({ kind: 'link', token })     a complaint's private token (emailed,
                                                           and kept on the device that sent it)
    the device: deviceStart / deviceList / deviceCreate    a trusted device, not signed in
  Each answer: { data, message } | { error, status }.
*/
const API = process.env.NEXT_PUBLIC_API_URL;

const call = async (path, { method = 'GET', body, headers = {} } = {}) => {
  try {
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    const response = await fetch(`${API}/support${path}`, {
      method,
      headers: {
        ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body ? { body: isForm ? body : JSON.stringify(body) } : {}),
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
    };
  } catch {
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

const blob = async (path, headers) => {
  try {
    const response = await fetch(`${API}/support${path}`, {
      headers,
      cache: 'no-store',
    });
    if (response.ok) return { blob: await response.blob() };
    const payload = await response.json().catch(() => ({}));
    return { error: payload?.message || 'The file could not be opened.' };
  } catch {
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// one complaint's calls, signed in or by its link
export const supportClient = ({ kind, token }) => {
  const base = kind === 'link' ? '/link/cases' : '/cases';
  const headers = () =>
    kind === 'link'
      ? { 'X-Support-Token': token }
      : { Authorization: `Bearer ${sessionStorage.getItem('token')}` };
  return {
    get: (id) => call(`${base}/${id}`, { headers: headers() }),
    messages: (id, after) =>
      call(
        `${base}/${id}/messages${after ? `?after=${encodeURIComponent(after)}` : ''}`,
        { headers: headers() }
      ),
    send: (id, form) =>
      call(`${base}/${id}/messages`, {
        method: 'POST',
        body: form,
        headers: headers(),
      }),
    typing: (id) =>
      call(`${base}/${id}/typing`, {
        method: 'POST',
        body: {},
        headers: headers(),
      }),
    file: (id, fileId) => blob(`${base}/${id}/files/${fileId}`, headers()),
    // { stars 1-5, comment } once closed, within 7 days, once
    rate: (id, body) =>
      call(`${base}/${id}/rating`, {
        method: 'POST',
        body,
        headers: headers(),
      }),
  };
};

const bearer = () => ({
  Authorization: `Bearer ${sessionStorage.getItem('token')}`,
});

// signed in
export const listComplaints = () => call('/cases', { headers: bearer() });
export const createComplaint = (form) =>
  call('/cases', { method: 'POST', body: form, headers: bearer() });
// admins: { confirm: true } it came from us, { confirm: false } it didn't
export const verifyComplaint = (id, confirm) =>
  call(`/cases/${id}/verify`, {
    method: 'POST',
    body: { confirm },
    headers: bearer(),
  });

// a trusted device, not signed in: device = { companyId, deviceToken }
export const deviceStart = (device) =>
  call('/device/start', { method: 'POST', body: device });
export const deviceList = (device, items) =>
  call('/device/list', { method: 'POST', body: { ...device, items } });
export const deviceCreate = (form) =>
  call('/device/cases', { method: 'POST', body: form });

// someone in SmartCo care is signed in now
export const careStatus = () => call('/status');
