'use client';

/*
  Expenses: running costs that are not stock (controllers/expenseController.js on the server).
  The same routes for admins (Expenses permission) and managers given it (their own branches).
*/
const request = async (method, path, body, fallback) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/expenses${path}`,
      {
        method,
        headers: {
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          Authorization: `Bearer ${sessionStorage.getItem('token')}`,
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

// -> { items, categories, help, branches, wholeBusiness, totals: { monthly } }
export const fetchExpensesService = () =>
  request('GET', '', null, 'Could not load expenses.');

// { name, category, branch (null: whole business), split?, repeat, date, endDate?, amount,
//   usefulLifeMonths?, notes? }
export const createExpenseService = (body) =>
  request('POST', '', body, 'Could not save the expense.');

// the fields to change; amount + amountFrom: a new amount from that day
export const updateExpenseService = (id, body) =>
  request('PUT', `/${id}`, body, 'Could not update the expense.');

export const deleteExpenseService = (id) =>
  request('DELETE', `/${id}`, null, 'Could not delete the expense.');
