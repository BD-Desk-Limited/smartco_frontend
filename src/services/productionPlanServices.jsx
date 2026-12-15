'use client';

// Production station: the published production plan for today and tomorrow at a branch, with
// what has been made today -> { data: { today, tomorrow, timezone } }
// (controllers/productionPlanController.js myProductionPlans)
const API = process.env.NEXT_PUBLIC_API_URL;

export const fetchMyProductionPlansService = async (branch) => {
  try {
    const response = await fetch(
      `${API}/production-plans?branch=${encodeURIComponent(branch)}`,
      {
        headers: {
          Authorization: `Bearer ${sessionStorage.getItem('token')}`,
        },
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data };
    return {
      error: payload?.message || 'Could not load the production plan',
      status: response.status,
    };
  } catch {
    return { error: 'Network error, please check your connection' };
  }
};
