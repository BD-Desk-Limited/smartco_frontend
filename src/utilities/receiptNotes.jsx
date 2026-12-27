// The company's receipt notes (Customers > Receipt notes), name and logo (Company information)
// come with the user from the server. An offline till only has the login token (id, no company),
// so the last ones this user saw online are kept on the device.
const keyFor = (userId) => `receiptNotes:${userId}`;
const businessKeyFor = (userId) => `receiptBusiness:${userId}`;

export const rememberReceiptNotes = (user) => {
  if (!user?._id) return;
  try {
    if (user.receiptNotes)
      localStorage.setItem(keyFor(user._id), JSON.stringify(user.receiptNotes));
    localStorage.setItem(
      businessKeyFor(user._id),
      JSON.stringify({
        companyName: user.companyName || '',
        companyLogo: user.companyLogo || null,
        branchBrands: user.branchBrands || {},
      })
    );
  } catch {
    // storage full or blocked: the till prints the plain thank-you offline
  }
};

// a user built from the token (offline): add the kept notes
export const withSavedReceiptNotes = (tokenUser) => {
  const id = tokenUser?.id || tokenUser?._id;
  if (!id) return tokenUser;
  let out = tokenUser;
  try {
    const saved = JSON.parse(localStorage.getItem(keyFor(id)));
    if (saved && !out.receiptNotes) out = { ...out, receiptNotes: saved };
  } catch {
    // nothing kept
  }
  try {
    const business = JSON.parse(localStorage.getItem(businessKeyFor(id)));
    if (business)
      out = {
        ...out,
        companyName: out.companyName || business.companyName,
        companyLogo: out.companyLogo || business.companyLogo,
        branchBrands: out.branchBrands || business.branchBrands || {},
      };
  } catch {
    // nothing kept
  }
  return out;
};

// what a branch's till and receipts show: its brand (Plus and up, Company information > Brands),
// or the business. -> { name, logo }
export const tillIdentityOf = (user, branchId) => {
  const brand = branchId ? user?.branchBrands?.[String(branchId)] : null;
  if (brand) return { name: brand.name || '', logo: brand.logo || null };
  return { name: user?.companyName || '', logo: user?.companyLogo || null };
};
