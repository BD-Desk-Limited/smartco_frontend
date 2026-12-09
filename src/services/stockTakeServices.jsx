'use client';

// Stock takes: count what is physically in a branch and reconcile it with the system. Branch
// managers (their branches) and admins with Materials Management start them and count.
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
      status: response.status,
      openId: payload?.openId,
      refresh: payload?.refresh === true,
    };
  } catch (error) {
    console.error('Stock take request failed:', error);
    return {
      error: 'Network error, please check your connection and try again',
      offline: true,
    };
  }
};

// -> [{ _id, number, branch, kind, scopeType, status, blind, startedBy, startedAt,
//       countedMaterials, figures }]
export const fetchStockTakesService = ({ branch, status } = {}) => {
  const query = new URLSearchParams();
  if (branch) query.set('branch', branch);
  if (status) query.set('status', status);
  return request('GET', `/stock-takes?${query}`);
};

// { branch, kind: 'full' | 'spot', scope: { type, categories, areas, materials }, blind,
//   staffBulk, note } -> the stock take (error 409 with openId: one is already open there)
export const startStockTakeService = (body) =>
  request('POST', '/stock-takes', body);

export const fetchStockTakeService = (id) =>
  request('GET', `/stock-takes/${id}`);

// -> { stockTake, areas, materials: [{ _id, name, unit, category, barcode, packs, areas,
//       batches, moreBatches }], counts }
export const fetchCountSheetService = (id) =>
  request('GET', `/stock-takes/${id}/sheet`);

// every batch of a material at the branch
export const fetchMaterialBatchesService = (id, material) =>
  request('GET', `/stock-takes/${id}/batches?material=${material}`);

// counts: [{ area, material, batch, packs: [{ packId, count }], loose, countedAt, remove? }]
// -> { saved, rejected: [{ index, message, retry? }] }
export const saveCountsService = (id, counts) =>
  request('PUT', `/stock-takes/${id}/counts`, { counts });

export const finishCountingService = (id) =>
  request('POST', `/stock-takes/${id}/finish`);

export const reopenCountingService = (id) =>
  request('POST', `/stock-takes/${id}/reopen`);

export const cancelStockTakeService = (id, reason) =>
  request('POST', `/stock-takes/${id}/cancel`, { reason });

/* staff count sheets: WIP at a work station (bulk too when the stock take allows it) */

// the stock take open at a branch, for counting from the sales point -> null when none is open,
// else { stockTake, areas (what this person may count), sheets (theirs) }
export const fetchOpenStockTakeService = (branch) =>
  request('GET', `/stock-takes/open?branch=${branch}`);

// managers: every count; staff: their own
export const fetchSheetsService = (id) =>
  request('GET', `/stock-takes/${id}/sheets`);

// start counting an area (or carry on with the count already open there) -> the sheet
export const startSheetService = (id, area) =>
  request('POST', `/stock-takes/${id}/sheets`, { area });

// -> the sheet with its figures (counts) and messages (trail)
export const fetchSheetService = (id, sheetId) =>
  request('GET', `/stock-takes/${id}/sheets/${sheetId}`);

export const saveSheetCountsService = (id, sheetId, counts) =>
  request('PUT', `/stock-takes/${id}/sheets/${sheetId}/counts`, { counts });

// mentions: ids of the people @-tagged in the note (from the sheet's `people`); they are told
export const submitSheetService = (id, sheetId, note, mentions = []) =>
  request('POST', `/stock-takes/${id}/sheets/${sheetId}/submit`, {
    note,
    mentions,
  });

export const approveSheetService = (id, sheetId, note, mentions = []) =>
  request('POST', `/stock-takes/${id}/sheets/${sheetId}/approve`, {
    note,
    mentions,
  });

export const sendBackSheetService = (id, sheetId, note, mentions = []) =>
  request('POST', `/stock-takes/${id}/sheets/${sheetId}/send-back`, {
    note,
    mentions,
  });

export const sheetMessageService = (id, sheetId, note, mentions = []) =>
  request('POST', `/stock-takes/${id}/sheets/${sheetId}/messages`, {
    note,
    mentions,
  });

// the messages on a count have been read
export const readSheetService = (id, sheetId) =>
  request('POST', `/stock-takes/${id}/sheets/${sheetId}/read`);

// remove a count with nothing on it
export const removeSheetService = (id, sheetId) =>
  request('DELETE', `/stock-takes/${id}/sheets/${sheetId}`);

// unread messages on the person's counts at a branch -> { unread, stockTake }
export const fetchUnreadCountMessagesService = (branch) =>
  request('GET', `/stock-takes/unread?branch=${branch}`);

// take a storage area with nothing counted off the stock take, or put it back
export const removeStockTakeAreaService = (id, area) =>
  request('POST', `/stock-takes/${id}/areas/${area}/remove`);
export const restoreStockTakeAreaService = (id, area) =>
  request('POST', `/stock-takes/${id}/areas/${area}/restore`);

/* review and posting (counting finished) */

// -> { stockTake, posted, checkedAt, reasonPercent, items, notCounted, activity, activityTotal,
//       sheets, summary, blockers, canPost } (computed now: asking again is "refresh")
export const fetchReviewService = (id) =>
  request('GET', `/stock-takes/${id}/review`);

// { reason?, investigate?, issued?, issuedReason? } -> the review
export const saveReviewItemService = (id, material, body) =>
  request('PUT', `/stock-takes/${id}/review/items/${material}`, body);

// an entry that reached the books after the count (key '<kind>:<id>'): include = it happened
// before the count -> the review
export const decideLateService = (id, key, include) =>
  request('PUT', `/stock-takes/${id}/review/late`, { key, include });

// production or waste waiting at the branch: { kind: 'conversion' | 'waste', record, approve,
// note? (why it is rejected) } -> the review
export const decideWaitingService = (id, body) =>
  request('POST', `/stock-takes/${id}/review/waiting`, body);

// back to counting, these marked to recount
export const sendForRecountService = (id, materials, note) =>
  request('POST', `/stock-takes/${id}/recount`, { materials, note });

// seenLate: the keys of the late entries the reviewer saw (a new one stops it: { refresh: true })
export const postStockTakeService = (id, seenLate) =>
  request('POST', `/stock-takes/${id}/post`, { seenLate });

// the company's stock take settings -> { reasonPercent, canEdit }
export const fetchStockTakeSettingsService = () =>
  request('GET', '/stock-takes/settings');

// { reasonPercent } (admins) -> the settings
export const saveStockTakeSettingsService = (body) =>
  request('PUT', '/stock-takes/settings', body);

// count schedules: how often a branch counts everything (list null) or a count list, and whether
// it is on time. branch: one branch; none: every branch the user has (the dashboard).
// -> [{ _id, branch, list, what, frequency, days, every, lastCountedAt, lastStockTake, dueDay,
//      state: 'ok' | 'due' | 'overdue' | 'never' | 'counting', daysLate, open }]
export const fetchSchedulesService = (branch) =>
  request(
    'GET',
    `/stock-takes/schedules${branch ? `?branch=${encodeURIComponent(branch)}` : ''}`
  );

// { branch, list (null: full count), frequency, days? } -> the branch's schedules
export const saveScheduleService = (body) =>
  request('PUT', '/stock-takes/schedules', body);

// -> the branch's schedules
export const removeScheduleService = (id) =>
  request('DELETE', `/stock-takes/schedules/${id}`);
