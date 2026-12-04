'use client';

// My staffs: branch managers (their branches) and admins set where each staff member works.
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
    console.error('My staffs request failed:', error);
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};

// -> { staff: [{ _id, fullName, staffId, profilePictureUrl, active, position, branches }],
//      branches: [{ _id, name }] }
export const fetchMyStaffService = () => request('GET', '/my-staffs');

// position: 'seller' | 'production' -> the staff member
export const setStaffPositionService = (id, position) =>
  request('PUT', `/my-staffs/${id}/position`, { position });
