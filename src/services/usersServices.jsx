'use client';

// safely access sessionStorage in client-side code
// This function checks if the code is running in a browser environment
const getToken = () => {
  if (typeof window !== 'undefined') {
    return sessionStorage.getItem('token');
  }
  return null;
};

//get all users by company id
export const getAllUsersByCompanyId = async () => {
  const token = getToken();
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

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
    return { error: 'error fetching users, please try again' };
  }
};

//deactivate user
export const toggleUserStatus = async (userIds, status) => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/users/status`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          userIds: userIds,
          status: status,
        }),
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
    return { error: 'error updating user status, please try again' };
  }
};

//create user
export const createUserService = async (body) => {
  const token = getToken();

  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (response.ok) {
      const responseData = await response.json();
      return { data: responseData };
    } else {
      const errorData = await response.json();
      const errorMessage = errorData.message;
      return { error: errorMessage };
    }
  } catch (error) {
    console.error('Error:', error);
    return { error: 'error creating user, please try again' };
  }
};

//delete users by id
export const deleteUsersById = async (userIds) => {
  const token = getToken();
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ userIds: userIds }),
    });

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
    return { error: 'error deleting users, please try again' };
  }
};

//get user by id
export const getUserById = async (userId) => {
  const token = getToken();
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/users/${userId}`,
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
    return { error: 'error fetching user, please try again' };
  }
};

//update user
export const updateUserService = async (userId, body, file) => {
  const token = getToken();

  try {
    const formData = new FormData();
    formData.append('data', JSON.stringify(body));

    if (file) {
      formData.append('file', file);
    }

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/users/${userId}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      }
    );

    if (response.ok) {
      const responseData = await response.json();
      return { data: responseData };
    } else {
      const errorData = await response.json();
      const errorMessage = errorData.message;
      return { error: errorMessage };
    }
  } catch (error) {
    console.error('Error:', error);
    return { error: 'error updating user data, please try again' };
  }
};

// Update the logged-in user's profile picture
export const updateProfilePictureService = async (file) => {
  const token = getToken();

  try {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/users/me/profile-picture`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      }
    );

    if (response.ok) {
      const responseData = await response.json();
      return { data: responseData };
    } else {
      const errorData = await response.json();
      return { error: errorData.message };
    }
  } catch (error) {
    console.error('Error:', error);
    return { error: 'error updating profile picture, please try again' };
  }
};

// Update the logged-in admin's own details (fullName, email, phoneNumber)
export const updateMyProfileService = async (body) => {
  const token = getToken();

  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/users/me`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      }
    );

    if (response.ok) {
      const responseData = await response.json();
      return { data: responseData };
    } else {
      const errorData = await response.json();
      return { error: errorData.message };
    }
  } catch (error) {
    console.error('Error:', error);
    return { error: 'error updating profile, please try again' };
  }
};

// Delete the logged-in user's profile picture
export const deleteProfilePictureService = async () => {
  const token = getToken();

  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/users/me/profile-picture`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.ok) {
      const responseData = await response.json();
      return { data: responseData };
    } else {
      const errorData = await response.json();
      return { error: errorData.message };
    }
  } catch (error) {
    console.error('Error:', error);
    return { error: 'error deleting profile picture, please try again' };
  }
};

//users teams
export const getAllTeamsByCompanyID = async () => {
  const token = getToken();
  try {
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/teams`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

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
    return { error: 'error fetching teams, please try again' };
  }
};

const postMe = async (path, body, fallback) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/users/me${path}`,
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

// Changing your own email / phone: codes go to your current email (always), and the new email /
// phone. -> { data: { sentTo: { current, email, phone }, expiresAt } }
export const startMyContactChangeService = ({ email, phoneNumber }) =>
  postMe(
    '/contact-change',
    { email, phoneNumber },
    'Could not send the verification codes.'
  );

// { currentCode, emailCode?, phoneCode? } -> { data: { _id, fullName, email, phoneNumber } }
export const confirmMyContactChangeService = (codes) =>
  postMe(
    '/contact-change/confirm',
    codes,
    'Could not change your contact details.'
  );

// Permissions page (User management): who has what, who gave it, who may give it.
const permissions = async (method, path, body, fallback) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/users${path}`,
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

// -> { data: { permissions, users: [{ ..., cells: { [name]: { granted, canGrant, grantedBy, grantedOn } } }], viewer } }
export const fetchPermissionsService = () =>
  permissions('GET', '/permissions', null, 'Could not load permissions.');

// one change -> { data: { user (the row), changes, review (their grants to keep or take) } }
export const changePermissionService = (
  userId,
  { accessName, granted, canGrant }
) =>
  permissions(
    'PATCH',
    `/${userId}/permissions`,
    { accessName, granted, canGrant },
    'Could not change the permission.'
  );

// the grants someone made that they can no longer give -> { data: { from, items } }
export const fetchGrantReviewService = (userId) =>
  permissions(
    'GET',
    `/permissions/review/${userId}`,
    null,
    'Could not load the grants to review.'
  );

// items: [{ user, accessName, keep }] -> { data: { done, skipped } }
export const applyGrantReviewService = (from, items) =>
  permissions(
    'POST',
    '/permissions/review',
    { from, items },
    'Could not save the review.'
  );

// apply false: the list only -> { data: { from, days, items } }; apply true -> { data: { done, skipped } }
export const undoGrantsService = (userId, days, apply = false) =>
  permissions(
    'POST',
    '/permissions/undo',
    { userId, days, apply },
    'Could not undo the grants.'
  );

// -> { data: { items, more, next } }
export const fetchPermissionsLogService = ({ user, by, before } = {}) => {
  const query = new URLSearchParams(
    Object.entries({ user, by, before }).filter(([, v]) => v)
  ).toString();
  return permissions(
    'GET',
    `/permissions/log${query ? `?${query}` : ''}`,
    null,
    'Could not load the activity.'
  );
};
