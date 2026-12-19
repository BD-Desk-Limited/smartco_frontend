'use client';

// The till's log of what happened before a sale was paid (parks, returns, deletions, removals),
// sent in batches (utilities/tillEventLog.jsx) -> { data: { saved, duplicates, rejected } }
const API = process.env.NEXT_PUBLIC_API_URL;

export const sendTillEventsService = async (events) => {
  try {
    const response = await fetch(`${API}/till-events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionStorage.getItem('token')}`,
      },
      body: JSON.stringify({ events }),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data };
    return {
      error: payload?.message || 'Could not send the till log',
      status: response.status,
    };
  } catch {
    return { error: 'Network error', offline: true };
  }
};
