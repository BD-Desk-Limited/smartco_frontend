/*
  The complaints this device sent without signing in (the Chatbox on the welcome page): each one's
  id and private token, kept in this browser per business. "Clear chat history" only takes one off
  this device: SmartCo keeps the conversation.
*/
const keyOf = (companyId) => `smartco.support.${companyId}`;

export const readComplaints = (companyId) => {
  try {
    const list = JSON.parse(localStorage.getItem(keyOf(companyId)) || '[]');
    return Array.isArray(list) ? list.filter((x) => x?.id && x?.t) : [];
  } catch {
    return [];
  }
};

export const keepComplaint = (companyId, id, t) => {
  const list = readComplaints(companyId).filter((x) => x.id !== id);
  list.unshift({ id, t });
  localStorage.setItem(keyOf(companyId), JSON.stringify(list.slice(0, 100)));
};

export const forgetComplaint = (companyId, id) =>
  localStorage.setItem(
    keyOf(companyId),
    JSON.stringify(readComplaints(companyId).filter((x) => x.id !== id))
  );

export const tokenOf = (companyId, id) =>
  readComplaints(companyId).find((x) => x.id === id)?.t || null;
