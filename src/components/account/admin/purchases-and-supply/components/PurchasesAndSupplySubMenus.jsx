const TOP_MENU_URL = '/pages/account/admin/purchases';

export const PURCHASES_AND_SUPPLY_SUBMENUS = [
  {
    name: 'new-purchase',
    label: 'Record a purchase',
    link: `${TOP_MENU_URL}/new-purchase`,
  },
  {
    name: 'my-purchases',
    label: 'My Purchases',
    link: `${TOP_MENU_URL}/`,
  },
  {
    name: 'suppliers',
    label: 'Suppliers',
    link: `${TOP_MENU_URL}/suppliers`,
    adminOnly: true, // add / edit / delete: admins with Purchases & Supply access
  },
];
