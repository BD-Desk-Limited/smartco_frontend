'use client';

// safely access sessionStorage in client-side code
// This function checks if the code is running in a browser environment
const getToken = () => {
  if (typeof window !== 'undefined') {
    return sessionStorage.getItem('token');
  }
  return null;
};

//create tax band
export const createTaxBand = async (taxBandData) => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/tax-bands`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(taxBandData),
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
    return { error: 'error creating tax band, please try again' };
  }
};

//get all taxbands with associated branches and historical rates by company id
export const getAllTaxBandDetailsByCompanyId = async () => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/tax-bands/branches-and-history`,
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
    return { error: 'error fetching tax bands, please try again' };
  }
};

//get all taxbands by company id
export const getAllTaxBandsByCompanyId = async () => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/tax-bands`,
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
    return { error: 'error fetching tax bands, please try again' };
  }
};

//delete taxband by id
export const deleteTaxBandById = async (bandId) => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/tax-bands/${bandId}`,
      {
        method: 'DELETE',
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
    return { error: 'error deleting tax band, please try again' };
  }
};

//get taxbandDetails by id
export const getTaxBandDetailsById = async (bandId) => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/tax-bands/minimal/${bandId}`,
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
    return { error: 'error fetching tax band details, please try again' };
  }
};

//update taxbandDetails
export const updateTaxBand = async (updatedTaxBandData) => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/tax-bands/${updatedTaxBandData._id}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updatedTaxBandData),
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
    return { error: 'error updating tax band, please try again' };
  }
};

//delete a rate entry from a taxband by its ID
export const deleteTaxRateEntryService = async (taxBandId, rateEntryId) => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/tax-bands/${taxBandId}/${rateEntryId}`,
      {
        method: 'PATCH',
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
    return { error: 'error deleting tax rate entry, please try again' };
  }
};

// VAT report (Tax Management): how the VAT on sales was arrived at (controllers/taxReportController.js)
const postVat = async (path, body, fallback) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/tax-bands/report/vat${path}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify(body),
      }
    );
    if (body.format === 'csv') {
      if (response.ok) return { data: await response.blob() };
      const payload = await response.json().catch(() => ({}));
      return { error: payload.message || fallback };
    }
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data };
    return { error: payload.message || fallback };
  } catch (error) {
    console.error(fallback, error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// { from, to, branchIds? } -> { totals, byRate, byBranch, byPeriod, byProduct, checks, currency, filters }
export const fetchVatReportService = ({ from, to, branchIds = [] }) =>
  postVat(
    '',
    { from, to, ...(branchIds.length ? { branchIds } : {}) },
    'Could not load the VAT report.'
  );

// every sold line: filters { product, branch, day, rate ('exempt' | 'none' | number), orderId,
// checksOnly }, page, pageSize -> { items, total, page, pages, sums }
export const fetchVatLinesService = ({ from, to, branchIds = [], ...rest }) =>
  postVat(
    '/lines',
    { from, to, ...(branchIds.length ? { branchIds } : {}), ...rest },
    'Could not load the sold lines.'
  );

// the same lines as a CSV file -> { data: Blob }
export const downloadVatLinesService = ({
  from,
  to,
  branchIds = [],
  ...rest
}) =>
  postVat(
    '/lines',
    {
      from,
      to,
      ...(branchIds.length ? { branchIds } : {}),
      ...rest,
      format: 'csv',
    },
    'Could not download the lines.'
  );
