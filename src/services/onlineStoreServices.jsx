'use client';

// Online store (Pro): the business side of the store in the customer app.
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

// each branch's store -> { branches: [{ _id, name, enabled, status: 'off' | 'not_ready' | 'live',
// missing: ['products' | 'payout'], listed, paidTo: 'company' | 'branch' | null,
// payout: { bankName, accountName, accountLast4, held } | null (admins only) }],
// companyPayout, canManagePayouts, summary: { live, notReady, off, on } }
export const fetchOnlineStoreService = () => request('GET', '/online-store');

// the general switch: every branch this user manages -> the overview
export const setAllStoresEnabledService = (enabled) =>
  request('PUT', '/online-store/enabled', { enabled });

// one branch's store -> { branch (an overview row), groups: [{ _id, name, products: [ids], hidden }],
// products: [{ _id, name, category, imageURL, stock: 'in' | 'low' | 'out' | 'gone', listed,
// madeToOrder, prepMinutes (here), productPrepMinutes, branchPrepMinutes (null: the product's),
// group }], canEditGroups, maxPrepMinutes }
export const fetchBranchStoreService = (branch) =>
  request('GET', `/online-store/branches/${encodeURIComponent(branch)}`);

// the business's part of every branch's link (admins) -> the overview
export const setCompanyLinkService = (slug) =>
  request('PUT', '/online-store/link', { slug });

// the logo, banner and business type customers see (admins) -> the overview.
// form: FormData with logo?, banner? (files), businessType?, businessTypeOther?, removeLogo?,
// removeBanner? ('true')
export const setStoreBrandingService = async (form) => {
  try {
    const response = await fetch(`${API}/online-store/branding`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${sessionStorage.getItem('token')}` },
      body: form,
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data, message: payload.message };
    return {
      error: payload?.message || 'Something went wrong, please try again',
      status: response.status,
    };
  } catch {
    return {
      error: 'Network error, please check your connection and try again',
      offline: true,
    };
  }
};

// the branch's part of its link -> the branch's store
export const setBranchLinkService = (branch, slug) =>
  request('PUT', `/online-store/branches/${encodeURIComponent(branch)}/link`, {
    slug,
  });

// the branch's store on / off -> the branch's store
export const setBranchStoreEnabledService = (branch, enabled) =>
  request(
    'PUT',
    `/online-store/branches/${encodeURIComponent(branch)}/enabled`,
    { enabled }
  );

// { products: [ids], listed?, prepMinutes? } at the branch -> the branch's store
// (prepMinutes: this branch's own time for made-to-order products; null: the product's time)
export const setBranchProductsService = (branch, body) =>
  request(
    'PUT',
    `/online-store/branches/${encodeURIComponent(branch)}/products`,
    body
  );

// hide a shared group at the branch (or show it again) -> the branch's store
export const setGroupHiddenService = (branch, group, hidden) =>
  request(
    'PUT',
    `/online-store/branches/${encodeURIComponent(branch)}/groups/${encodeURIComponent(group)}`,
    { hidden }
  );

// the shared store groups (admins) -> { groups: [{ _id, name, products }] }
export const createStoreGroupService = (name) =>
  request('POST', '/online-store/groups', { name });
export const orderStoreGroupsService = (groups) =>
  request('PUT', '/online-store/groups/order', { groups });
// { name?, products? (in order), add?, remove? }
export const updateStoreGroupService = (group, body) =>
  request('PUT', `/online-store/groups/${encodeURIComponent(group)}`, body);
export const deleteStoreGroupService = (group) =>
  request('DELETE', `/online-store/groups/${encodeURIComponent(group)}`);

// bank accounts the stores are paid into (admins)
// -> { banks: [{ code, name }] }
export const fetchPayoutBanksService = () =>
  request('GET', '/online-store/payouts/banks');
// -> { bankCode, bankName, accountLast4, accountName } (the name the bank has)
export const checkPayoutAccountService = (bankCode, accountNumber, bankName) =>
  request('POST', '/online-store/payouts/check', {
    bankCode,
    accountNumber,
    bankName,
  });
// { bankCode, bankName, accountNumber, accountName (as confirmed) } -> the overview
export const setCompanyPayoutService = (body) =>
  request('PUT', '/online-store/payout', body);
// the same, for one branch -> that branch's store
export const setBranchPayoutService = (branch, body) =>
  request(
    'PUT',
    `/online-store/branches/${encodeURIComponent(branch)}/payout`,
    body
  );
// the branch goes back to the company account -> that branch's store
export const removeBranchPayoutService = (branch) =>
  request(
    'DELETE',
    `/online-store/branches/${encodeURIComponent(branch)}/payout`
  );
// the last changes -> { changes: [{ _id, action: 'set' | 'change' | 'remove', before, after, by, at }] }
export const fetchPayoutHistoryService = (branch) =>
  request(
    'GET',
    `/online-store/payouts/history${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`
  );

// a branch's store settings: { settings: {...} } or { reset: true } -> that branch's store
export const setBranchSettingsService = (branch, body) =>
  request(
    'PUT',
    `/online-store/branches/${encodeURIComponent(branch)}/settings`,
    body
  );
// the same settings at other branches (admins) -> this branch's store
export const copyBranchSettingsService = (branch, branches) =>
  request(
    'POST',
    `/online-store/branches/${encodeURIComponent(branch)}/settings/copy`,
    { branches }
  );

// ---- map pins and new customers nearby (backend onlineStoreLocationController.js) ----
// places matching an address -> { places: [{ label, lat, lng, city }] }
export const searchPlacesService = (q) =>
  request('GET', `/online-store/places?q=${encodeURIComponent(q)}`);
// a pin -> { label, city }
export const reversePlaceService = (lat, lng) =>
  request('GET', `/online-store/places/reverse?lat=${lat}&lng=${lng}`);
// { lat, lng, city? } | { remove: true } -> the branch's store
export const setBranchLocationService = (branch, body) =>
  request(
    'PUT',
    `/online-store/branches/${encodeURIComponent(branch)}/location`,
    body
  );
// show the business to new customers nearby (admins) -> the overview
export const setStoreDiscoveryService = (showNearby) =>
  request('PUT', '/online-store/discovery', { showNearby });
