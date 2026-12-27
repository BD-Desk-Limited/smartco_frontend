'use client';

// safely access sessionStorage in client-side code
// This function checks if the code is running in a browser environment
const getToken = () => {
  if (typeof window !== 'undefined') {
    return sessionStorage.getItem('token');
  }
  return null;
};

//get company details by id
export const getCompanyDetails = async () => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/companies`,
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
    return { error: 'error fetching branches, please try again' };
  }
};

// super admin: update the company's details (name, email, phoneNumber, address, businessType,
// numberOfEmployees; only the fields sent). -> { data: the saved details, message } | { error }
export const updateCompanyDetailsService = async (changes) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/companies`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(changes),
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data, message: payload.message };
    return {
      error: payload.message || 'Could not update the company details.',
    };
  } catch (error) {
    console.error('Error updating company details:', error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

const postCompany = async (path, body, fallback) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/companies${path}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(body),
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

// super admin: changing the company email / phone. Codes go to the current company email (always),
// and the new email / phone. -> { data: { sentTo: { current, email, phone }, expiresAt } }
export const startCompanyContactChangeService = ({ email, phoneNumber }) =>
  postCompany(
    '/contact-change',
    { email, phoneNumber },
    'Could not send the verification codes.'
  );

// { currentCode, emailCode?, phoneCode? } -> { data: the saved company details }
export const confirmCompanyContactChangeService = (codes) =>
  postCompany(
    '/contact-change/confirm',
    codes,
    'Could not change the contact details.'
  );

/*
  Receipt notes: the closing words under receipts (sale) and advance order notes (scheduled).
  Admins with Customer access (controllers/receiptNotesController.js on the server).
*/
const notesRequest = async (method, body, fallback) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/companies/receipt-notes`,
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

// -> { sale, scheduled, max }
export const fetchReceiptNotesService = () =>
  notesRequest('GET', null, 'Could not load the receipt notes.');

// { sale?, scheduled? } ('' goes back to the plain thank-you)
export const saveReceiptNotesService = (notes) =>
  notesRequest('PUT', notes, 'Could not save the receipt notes.');

// admins: the business's one logo (the till's header, receipts, the online store).
// file: a picture to save, or null to remove it. -> { data: { logo: url | null }, message } | { error }
export const setCompanyLogoService = async (file) => {
  const form = new FormData();
  if (file) form.append('logo', file);
  else form.append('remove', 'true');
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/companies/logo`,
      {
        method: 'PUT',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: form,
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data, message: payload.message };
    return { error: payload.message || 'Could not save the logo.' };
  } catch {
    return { error: 'Could not save the logo. Check your connection.' };
  }
};

// brands (Plus and up; admins). -> { data: { on, canEdit, brands, branches }, message } | { error }
const brandsRequest = async (path, method, form) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/companies/brands${path}`,
      {
        method,
        headers: { Authorization: `Bearer ${getToken()}` },
        ...(form ? { body: form } : {}),
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data, message: payload.message };
    return { error: payload.message || 'Could not save the brand.' };
  } catch {
    return { error: 'Could not reach the server. Check your connection.' };
  }
};
const brandForm = ({ name, logo, banner, removeLogo, branches }) => {
  const form = new FormData();
  if (name !== undefined) form.append('name', name);
  if (logo) form.append('logo', logo);
  if (banner) form.append('banner', banner);
  if (removeLogo) form.append('removeLogo', 'true');
  if (branches) form.append('branches', JSON.stringify(branches));
  return form;
};
export const fetchBrandsService = () => brandsRequest('', 'GET');
// brand: { name, logo? (File), branches? ([ids]) }
export const createBrandService = (brand) =>
  brandsRequest('', 'POST', brandForm(brand));
// changes: { name?, logo? (File), removeLogo?, branches? }
export const updateBrandService = (id, changes) =>
  brandsRequest(`/${encodeURIComponent(id)}`, 'PUT', brandForm(changes));
export const deleteBrandService = (id) =>
  brandsRequest(`/${encodeURIComponent(id)}`, 'DELETE');
