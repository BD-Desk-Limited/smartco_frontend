'use client';

// The company's subscription (admin Subscription page). Super admin and Subscription_Management only.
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
    };
  } catch (error) {
    console.error('Subscription request failed:', error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// -> { plan, access, currency, cycles, plans: [{ name, features: [{ feature, label, description }],
//      prices: { monthly, yearly }, startsAt }], trial, graceDays,
//      billing: { autoRenew, plan, cycle, card, lastRenewalError, lastRenewalAttemptAt },
//      periods: [...], payments: [...], paymentsReady, canDeactivate, canRequestData, lastDataRequestAt }
export const fetchSubscriptionService = () => request('GET', '/subscriptions');

// -> { authorizationUrl, reference }: send the browser to authorizationUrl (Paystack)
export const startCheckoutService = ({ plan, cycle }) =>
  request('POST', '/subscriptions/checkout', { plan, cycle });

// back from Paystack -> { status: 'success' | 'failed' | 'pending', failureReason, subscription }
export const verifyPaymentService = (reference) =>
  request('GET', `/subscriptions/verify/${encodeURIComponent(reference)}`);

// autoRenew false = cancel (the paid period still runs to its end)
export const setAutoRenewService = (body) =>
  request('PATCH', '/subscriptions/auto-renew', body);

export const removeCardService = () => request('DELETE', '/subscriptions/card');

// super admin: email support for a copy of the business data
export const requestDataService = (message) =>
  request('POST', '/subscriptions/data-request', { message });

// super admin: deactivate the company (everyone is signed out of it)
export const deactivateCompanyService = (companyId) =>
  request('PATCH', `/companies/${companyId}/deactivate`);
