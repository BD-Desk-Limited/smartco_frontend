// The company's receipt notes (Customers > Receipt notes) come with the user from the server. An
// offline till only has the login token (id, no company), so the last ones this user saw online
// are kept on the device.
const keyFor = (userId) => `receiptNotes:${userId}`;

export const rememberReceiptNotes = (user) => {
  if (!user?._id || !user.receiptNotes) return;
  try {
    localStorage.setItem(keyFor(user._id), JSON.stringify(user.receiptNotes));
  } catch {
    // storage full or blocked: the till prints the plain thank-you offline
  }
};

// a user built from the token (offline): add the kept notes
export const withSavedReceiptNotes = (tokenUser) => {
  const id = tokenUser?.id || tokenUser?._id;
  if (!id || tokenUser.receiptNotes) return tokenUser;
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(id)));
    return saved ? { ...tokenUser, receiptNotes: saved } : tokenUser;
  } catch {
    return tokenUser;
  }
};
