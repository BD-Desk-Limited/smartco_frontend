'use client';

// Stock take set-up: a branch's storage areas (where stock is kept, in walk order), a material's
// pack sizes (e.g. Box of 120), and what a scanned barcode is (a material or one of its packs).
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
    };
  } catch (error) {
    console.error('Stock set-up request failed:', error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// -> { branch, areas: [{ _id, name, kind: 'store' | 'station', order }], canManage }
export const fetchStorageAreasService = (branch) =>
  request('GET', `/storage-areas?branch=${branch}`);

// { branch, name, kind } -> the new area
export const createStorageAreaService = (body) =>
  request('POST', '/storage-areas', body);

// { name?, kind? } -> the area
export const updateStorageAreaService = (id, body) =>
  request('PATCH', `/storage-areas/${id}`, body);

export const removeStorageAreaService = (id) =>
  request('DELETE', `/storage-areas/${id}`);

// ids: every area of the branch, in walk order -> the areas
export const reorderStorageAreasService = (branch, ids) =>
  request('PUT', '/storage-areas/order', { branch, ids });

// a material's pack sizes the user can see ->
//   { unit, packs: [{ _id, name, quantity, barcode, branches: [{ _id, name }], allBranches,
//     editable }], branches: [{ _id, name }] (they may give a pack), canAdd, allBranchesAllowed }
export const fetchMaterialPacksService = (materialId) =>
  request('GET', `/materials/${materialId}/packs`);

// { name, quantity, barcode, branches: [ids] ([] = every branch, admins only) } -> the packs
export const addMaterialPackService = (materialId, pack) =>
  request('POST', `/materials/${materialId}/packs`, pack);

export const updateMaterialPackService = (materialId, packId, pack) =>
  request('PATCH', `/materials/${materialId}/packs/${packId}`, pack);

export const removeMaterialPackService = (materialId, packId) =>
  request('DELETE', `/materials/${materialId}/packs/${packId}`);

// -> { material: { _id, name, unit, isGroup, packs }, pack: { _id, name, quantity } | null };
// with a branch, only packs used there
export const lookupMaterialBarcodeService = (code, branch = null) =>
  request(
    'GET',
    `/materials/barcode/${encodeURIComponent(code)}${branch ? `?branch=${branch}` : ''}`
  );

/* count lists: saved groups of materials counted together (e.g. "Daily count") */

// -> [{ _id, name, materials: [{ _id, name }] }]
export const fetchCountListsService = (branch) =>
  request('GET', `/stock-count-lists?branch=${branch}`);

// { branch, name, materials: [ids] }
export const createCountListService = (body) =>
  request('POST', '/stock-count-lists', body);

// { name?, materials? }
export const updateCountListService = (id, body) =>
  request('PATCH', `/stock-count-lists/${id}`, body);

export const removeCountListService = (id) =>
  request('DELETE', `/stock-count-lists/${id}`);

// bulk pack sizes: the template's rows for some materials (none: all) ->
// { rows: [{ materialId, material, unit, packId, name, quantity, barcode, branches, editable }],
//   branches: [names], allBranchesAllowed }
export const fetchPackSheetService = (materialIds = []) =>
  request(
    'GET',
    `/materials/packs/sheet${materialIds.length ? `?materials=${materialIds.join(',')}` : ''}`
  );

// the branches the user may give packs -> { branches: [names], allBranchesAllowed }
export const fetchPackBranchesService = () =>
  request('GET', '/materials/packs/sheet?only=branches');

// check an uploaded sheet (apply: false), or check and save it (apply: true; nothing is saved if
// any row has an error) -> { rows: [{ row, material, name, action, message }], counts, saved }
export const bulkPacksService = (rows, apply = false) =>
  request('POST', '/materials/packs/bulk', { rows, apply });
