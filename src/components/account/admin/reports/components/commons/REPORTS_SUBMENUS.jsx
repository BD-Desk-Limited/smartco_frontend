// where the reports live for each side: admins (Reports access) and branch managers (their
// branches only; the same report screens, see side in SalesReports / InventoryReports)
export const REPORTS_BASE = {
  admin: '/pages/account/admin/reports',
  manager: '/pages/account/manager/reports',
};
const BASE_URL = REPORTS_BASE.admin;

// Left (green) menu of the Reports page. Add the other report groups here as they are built
// (Inventory, Production, Revenue and Profit, Customer Behaviour, Sales Forecasting).
export const REPORTS_SUBMENUS = [
  {
    name: 'sales-reports',
    label: 'Sales Reports',
    link: BASE_URL,
  },
  {
    name: 'inventory-reports',
    label: 'Inventory Reports',
    link: `${BASE_URL}/inventory`,
  },
  {
    name: 'profit-reports',
    label: 'Profit Reports',
    link: `${BASE_URL}/profit`,
  },
  {
    name: 'operational-reports',
    label: 'Operational Reports',
    link: BASE_URL,
    /* ---speed of service(how long it took to attend to customers. (filteres by can be filtered by sellers. and shift)), pending order effect, void, scheduled order fulfilment rate, product projection(what to make available and when) */
  },
  {
    name: 'staff-reports',
    label: 'Staff Reports',
    link: BASE_URL,
    /* staff slaes and production performance. high sales, profit, customer registrations(retention. accuracy(yield efficiency with expected yield), waste minimisation, and availability for production staff) */
  },
];

// the menu with the links of one side ('admin' | 'manager')
export const reportsSubmenus = (side = 'admin') =>
  REPORTS_SUBMENUS.map((menu) => ({
    ...menu,
    link: menu.link.replace(
      REPORTS_BASE.admin,
      REPORTS_BASE[side] || REPORTS_BASE.admin
    ),
  }));
