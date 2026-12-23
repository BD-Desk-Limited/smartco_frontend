'use client';

// What the bulk upload templates are filled with (the company's own lists, as they are today).
const API = process.env.NEXT_PUBLIC_API_URL;

export const fetchUploadTemplateDataService = async (kind) => {
  try {
    const response = await fetch(`${API}/upload-templates/${kind}`, {
      headers: { Authorization: `Bearer ${sessionStorage.getItem('token')}` },
    });
    const payload = await response.json().catch(() => ({}));
    if (response.ok) return { data: payload.data };
    return {
      error: payload?.message || 'Something went wrong, please try again',
    };
  } catch {
    return {
      error: 'Network error, please check your connection and try again',
    };
  }
};
