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
