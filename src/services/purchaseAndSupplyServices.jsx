'use client';

// safely access sessionStorage in client-side code
// This function checks if the code is running in a browser environment
const getToken = () => {
  if (typeof window !== 'undefined') {
    return sessionStorage.getItem('token');
  }
  return null;
};

// fetch suppliers that belong to a company by id and search term
export const fetchSuppliersByCompanyIdService = async (searchParams) => {
  const token = getToken();
  const params = new URLSearchParams(searchParams);
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/suppliers/search?${params}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.ok) {
      const responseData = await response.json();
      return { data: responseData.data };
    } else {
      const errorData = await response.json();
      const errorMessage = errorData.message;
      return { error: errorMessage };
    }
  } catch (error) {
    console.error('Error:', error);
    return { error: 'error fetching suppliers, please try again' };
  }
};

//save a purchase record
export const savePurchaseRecordService = async (purchaseRecord) => {
  console.log(purchaseRecord);
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/material-purchases/create`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(purchaseRecord),
      }
    );

    if (response.ok) {
      const responseData = await response.json();
      return { data: responseData.data };
    } else {
      const errorData = await response.json();
      const errorMessage = errorData.message;
      return { error: errorMessage };
    }
  } catch (error) {
    console.error('Error:', error);
    return { error: 'error saving purchase record, please try again' };
  }
};

// fetch all purchase records based on filters and search term
export const fetchPurchaseRecordsService = async (searchBody) => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/material-purchases/search`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(searchBody),
      }
    );

    if (response.ok) {
      const responseData = await response.json();
      return { data: responseData.data };
    } else {
      const errorData = await response.json();
      const errorMessage = errorData.message;
      return { error: errorMessage };
    }
  } catch (error) {
    console.error('Error:', error);
    return { error: 'error fetching purchase records, please try again' };
  }
};

/*
  Suppliers: add, edit, delete (soft) and restore. Super admin, or admins with Purchases & Supply
  access (controllers/supplier/supplierController.js on the server). Each business keeps its own
  copy of a supplier's details; deleting hides the supplier from new purchases, past ones stay.
*/
const supplierRequest = async (method, path, body, fallback) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/suppliers${path}`,
      {
        method,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          Authorization: `Bearer ${getToken()}`,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data, message: payload.message };
    return { error: payload.message || fallback };
  } catch (error) {
    console.error(fallback, error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// suppliers: [{ name, address, email, phone, contactPerson?, notes? }] (at most 100)
export const createSuppliersService = (suppliers) =>
  supplierRequest('POST', '', suppliers, 'Could not add the supplier.');

export const updateSupplierService = (id, changes) =>
  supplierRequest('PATCH', `/${id}`, changes, 'Could not save the supplier.');

export const deleteSupplierService = (id) =>
  supplierRequest('DELETE', `/${id}`, null, 'Could not delete the supplier.');

export const restoreSupplierService = (id) =>
  supplierRequest(
    'POST',
    `/${id}/restore`,
    null,
    'Could not restore the supplier.'
  );
