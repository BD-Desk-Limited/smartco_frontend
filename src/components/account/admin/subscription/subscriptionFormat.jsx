// Shared formatting for the Subscription page and the plan notices.

export const formatPlanDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

export const formatPrice = (amount, currency = 'NGN') => {
  if (amount === null || amount === undefined) return '';
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Number(amount).toLocaleString()}`;
  }
};

export const CYCLE_LABELS = { monthly: 'Monthly', yearly: 'Yearly' };
export const CYCLE_UNITS = { monthly: 'month', yearly: 'year' };

export const KIND_LABELS = {
  paid: 'Paid',
  trial: 'Free trial',
  free: 'Free days',
  grant: 'Given by SmartCo',
};

export const PAYMENT_STATUS = {
  success: { label: 'Paid', className: 'bg-green-100 text-green-800' },
  pending: { label: 'Waiting', className: 'bg-amber-100 text-amber-800' },
  failed: { label: 'Failed', className: 'bg-red-100 text-red-800' },
};

// a payment given back (its period was cancelled before it started)
export const REFUND_STATUS = {
  requested: {
    label: 'Refund pending',
    className: 'bg-amber-100 text-amber-800',
  },
  pending: {
    label: 'Refund pending',
    className: 'bg-amber-100 text-amber-800',
  },
  processed: { label: 'Refunded', className: 'bg-blue-100 text-blue-800' },
  failed: { label: 'Refund failed', className: 'bg-red-100 text-red-800' },
};
