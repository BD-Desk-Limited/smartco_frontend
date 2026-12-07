'use client';

// Shifts: My shifts (set-up, open, members, end / open sales, close) and the sales point's own shift.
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

// the till's shift at a branch -> { enabled, shift: { _id, number, name, openedBy, openedAt,
// position, storeKeeper, sales: { state, endsAt, changedBy } } | null, serverTime }
export const fetchMyShiftService = (branch) =>
  request('GET', `/shifts/mine?branch=${encodeURIComponent(branch)}`);

// branches where a usual shift should be open and none is -> [{ branch, name, start }]
export const fetchShiftRemindersService = () =>
  request('GET', '/shifts/reminders');

// -> { enabled, names: [{ name, start, end }], countdownMinutes, planHasShifts, canEdit }
export const fetchShiftSettingsService = (branch) =>
  request('GET', `/shifts/settings?branch=${encodeURIComponent(branch)}`);
export const saveShiftSettingsService = (body) =>
  request('PUT', '/shifts/settings', body);

// -> [{ _id, number, name, branch, status, sales: { state, endsAt, changedBy }, members:
//      [{ user: { _id, name, staffId }, position, storeKeeper }], openedBy, openedAt, ... }]
// from / to: YYYY-MM-DD (opened in that period). Never needs the plan (past records stay open).
export const fetchShiftsService = ({ branch, status, from, to } = {}) => {
  const q = new URLSearchParams();
  if (branch) q.set('branch', branch);
  if (status) q.set('status', status);
  if (from) q.set('from', from);
  if (to) q.set('to', to);
  return request('GET', `/shifts?${q}`);
};
// { branch, name, members: [{ user, position, storeKeeper }] }
export const openShiftService = (body) => request('POST', '/shifts', body);
// { add: [{ user, position, storeKeeper }], remove: [userId] }
export const updateShiftMembersService = (id, body) =>
  request('PUT', `/shifts/${id}/members`, body);
export const endShiftSalesService = (id, minutes) =>
  request(
    'POST',
    `/shifts/${id}/sales/end`,
    minutes === undefined ? {} : { minutes }
  );
export const openShiftSalesService = (id) =>
  request('POST', `/shifts/${id}/sales/open`);
export const closeShiftService = (id) => request('POST', `/shifts/${id}/close`);

/* stock issues on a shift (bulk store -> work station; nothing is posted) */

// -> { issues: [issue], people: [{ _id, name, role }] (to tag), members: [{ _id, name, position }],
//      role: { member, storeKeeper, manager, issuer, shiftOpen } }
// issue: { _id, kind, source, material: { _id, name, unit }, quantity, issuedQuantity,
//   agreedQuantity, status, receiver, requestedBy, issuedBy, rejectedBy, rejectReason, trail,
//   unread, can: { remove, issue, reject, withdraw, confirm, dispute, resolve, reopen, message } }
export const fetchShiftIssuesService = (shiftId) =>
  request('GET', `/shifts/${shiftId}/issues`);
// -> { materials: [{ _id, name, unit, prepared }] }
export const fetchIssueOptionsService = (shiftId) =>
  request('GET', `/shifts/${shiftId}/issue-options`);
// { material, quantity, note }
export const requestStockService = (shiftId, body) =>
  request('POST', `/shifts/${shiftId}/issues/request`, body);
// { receiver, items: [{ material, quantity }], note, source?: { kind, id } }
export const giveStockService = (shiftId, body) =>
  request('POST', `/shifts/${shiftId}/issues/give`, body);
export const confirmIssuesService = (ids) =>
  request('POST', '/shifts/issues/confirm', { ids });
// action: remove | issue | reject | withdraw | dispute | resolve | reopen | messages | read
export const issueActionService = (id, action, body = {}) =>
  request('POST', `/shifts/issues/${id}/${action}`, body);
// one shift (as in the list)
export const fetchShiftService = (id) => request('GET', `/shifts/${id}`);
// back to the store: { items: [{ material, quantity }], holder?, note } (holder: a manager taking
// stock back from someone on the shift; without it, the person returns what they hold)
export const returnStockService = (shiftId, body) =>
  request('POST', `/shifts/${shiftId}/issues/return`, body);

// a past shift, everything that happened on it -> { currency, shift, trail: [{ action, text, by,
//   at, note, who }], sales: { count, total, bySeller: [{ name, count, total }] },
//   issues: { out, back, disputed, rejected }, waste: { [status]: n }, production: { [status]: n } }
export const fetchShiftSummaryService = (id) =>
  request('GET', `/shifts/${id}/summary`);

/* the shift count, opening stock and handover (a sandbox: nothing is posted) */

// -> { status: none | counting, listName, areas: [{ _id, name }] (work stations), materials:
//      [{ _id, name, unit, category, prepared, packs, batches: [] }], counts: [line], canCount }
export const fetchShiftCountService = (id) =>
  request('GET', `/shifts/${id}/count`);
// { list? }: a manager starts it (sales ended first)
export const startShiftCountService = (id, list) =>
  request('POST', `/shifts/${id}/count/start`, list ? { list } : {});
// { counts: [{ area, material, packs: [{ packId, count }], loose, remove? }] } -> { saved, rejected }
export const saveShiftCountsService = (id, counts) =>
  request('PUT', `/shifts/${id}/count`, { counts });
// -> { status, listName, rows: [{ material, name, unit, opening, issued, returned, sold, used,
//      made, wasted, expected, counted, areas, variance, percent, overLimit, reason }], waiting:
//      { production, waste }, reasonPercent, needReasons }
export const fetchShiftCountReviewService = (id) =>
  request('GET', `/shifts/${id}/count/review`);
export const saveShiftCountReasonService = (id, material, reason) =>
  request('PUT', `/shifts/${id}/count/reason`, { material, reason });
// -> { source: shift | stockTake | none, number, counted, at, items: [{ material, name, unit,
//      quantity }], changes, handover: { status, by, at, note } }
export const fetchShiftOpeningService = (id) =>
  request('GET', `/shifts/${id}/opening`);
// { material, quantity, reason } (managers)
export const changeShiftOpeningService = (id, body) =>
  request('PUT', `/shifts/${id}/opening`, body);
// { confirm: true } or { confirm: false, note } (staff on the shift)
export const shiftHandoverService = (id, body) =>
  request('POST', `/shifts/${id}/handover`, body);
// a stock take: counted shifts it can take its WIP figures from, and taking them
export const fetchShiftClosingsForStockTakeService = (stockTakeId) =>
  request('GET', `/shifts/stock-takes/${stockTakeId}/closings`);
export const applyShiftClosingService = (stockTakeId, shift) =>
  request('POST', `/shifts/stock-takes/${stockTakeId}/use`, { shift });
