import {
  FaChartBar,
  FaUsers,
  FaAddressBook,
  FaPercent,
  FaShoppingBag,
  FaBoxes,
  FaHome,
  FaShippingFast,
  FaWindows,
  FaChartLine,
  FaExchangeAlt,
  FaMoneyCheckAlt,
  FaUserClock,
  FaReceipt,
  FaStore,
  FaTv,
} from 'react-icons/fa';

export const ADMIN_BASE_PATH = '/pages/account/admin';

// One list for the desktop sidebar and the mobile bottom bar / "More" sheet.
// `link` is relative to ADMIN_BASE_PATH. `mobileTab` marks the items that get
// their own slot in the phone bottom bar; everything else lives under "More".
export const ADMIN_MENU = [
  {
    name: 'dashboard',
    Icon: FaWindows,
    ActiveIcon: FaWindows,
    link: '/',
    label: 'Dashboard',
    shortLabel: 'Home',
    requiredAccess: null,
    mobileTab: true,
  },
  {
    name: 'reports',
    Icon: FaChartBar,
    ActiveIcon: FaChartLine,
    link: '/reports',
    label: 'Reports',
    requiredAccess: 'Reports',
    mobileTab: true,
  },
  {
    name: 'cash-reconciliation',
    Icon: FaMoneyCheckAlt,
    ActiveIcon: FaMoneyCheckAlt,
    link: '/cash-reconciliation',
    label: 'Cash Reconciliation',
    shortLabel: 'Banking',
    feature: 'cash_reconciliation', // plan feature: shown with a lock without it
    requiredAccess: 'Finance_Management',
  },
  {
    // running costs that are not stock (every plan); the Net profit report uses them
    name: 'expenses',
    Icon: FaReceipt,
    ActiveIcon: FaReceipt,
    link: '/expenses',
    label: 'Indirect costs',
    requiredAccess: 'Expenses_Management',
  },
  {
    name: 'purchases-and-supply',
    Icon: FaShippingFast,
    ActiveIcon: FaShippingFast,
    link: '/purchases',
    label: 'Purchases and Supply',
    shortLabel: 'Purchases',
    requiredAccess: 'Purchases_And_Supply',
    mobileTab: true,
  },
  {
    name: 'inter-branch-transfers',
    Icon: FaExchangeAlt,
    ActiveIcon: FaExchangeAlt,
    link: '/inter-branch-transfers',
    label: 'Inter-Branch Transfers',
    shortLabel: 'Transfers',
    feature: 'transfers',
    requiredAccess: 'Inter-Branch_Transfers',
    mobileTab: true,
  },
  {
    // shifts at every branch (turning them off is open to every plan: no plan lock on the menu)
    name: 'my-shifts',
    Icon: FaUserClock,
    ActiveIcon: FaUserClock,
    link: '/my-shifts',
    label: 'My Shifts',
    shortLabel: 'Shifts',
    requiredAccess: 'Shift_Management',
  },
  {
    name: 'my-customers',
    Icon: FaAddressBook,
    ActiveIcon: FaAddressBook,
    link: '/my-customers',
    label: 'My Customers',
    requiredAccess: 'Customer_Management',
  },
  {
    name: 'my-products',
    Icon: FaShoppingBag,
    ActiveIcon: FaShoppingBag,
    link: '/product-management',
    label: 'My Products',
    requiredAccess: 'Products_Management',
  },
  {
    name: 'materials-management',
    Icon: FaBoxes,
    ActiveIcon: FaBoxes,
    link: '/manage-materials',
    label: 'Manage Materials',
    requiredAccess: 'Materials_Management',
  },
  {
    name: 'users-management',
    Icon: FaUsers,
    ActiveIcon: FaUsers,
    link: '/users-management',
    label: 'Users Management',
    requiredAccess: 'Users_Management',
  },
  {
    // the store in the customer app: what is listed, and the links to each branch (Pro)
    name: 'online-store',
    Icon: FaStore,
    ActiveIcon: FaStore,
    link: '/online-store',
    label: 'Online Store',
    shortLabel: 'Store',
    feature: 'online_store',
    requiredAccess: 'Online_Store_Management',
  },
  {
    // a branch's kitchen screen, self-service kiosk and waiting screen: codes to sign them in (Premium)
    name: 'screens',
    Icon: FaTv,
    ActiveIcon: FaTv,
    link: '/screens',
    label: 'Screens',
    feature: 'self_service',
    requiredAccess: 'Branch_Management',
  },
  {
    name: 'tax-management',
    Icon: FaPercent,
    ActiveIcon: FaPercent,
    link: '/tax-management',
    label: 'Tax Management',
    requiredAccess: 'Tax_Management',
  },
  {
    name: 'branch-management',
    Icon: FaHome,
    ActiveIcon: FaHome,
    link: '/branch-management',
    label: 'Branch Management',
    requiredAccess: 'Branch_Management',
  },
  // the Subscription is a tab of My Profile (header picture), not a menu
];

export const menuHref = (menu) =>
  `${ADMIN_BASE_PATH}${menu.link === '/' ? '' : menu.link}`;

// Which menu item a URL belongs to, e.g. /pages/account/admin/manage-materials/edit-material
// -> 'materials-management'. Returns null for pages with no menu item (My Profile).
export const menuNameForPath = (pathname = '') => {
  const rest = pathname.replace(ADMIN_BASE_PATH, '').replace(/\/+$/, '');
  if (rest === '') return 'dashboard';
  const match = ADMIN_MENU.find(
    (menu) =>
      menu.link !== '/' &&
      (rest === menu.link || rest.startsWith(`${menu.link}/`))
  );
  return match ? match.name : null;
};

// Pages a subscription manager may open while no plan is in force (user.plan.access)
export const pageOpenWithoutPlan = (pathname = '', access) => {
  const rest = pathname.replace(ADMIN_BASE_PATH, '').replace(/\/+$/, '');
  // Help (complaints to SmartCo) is always open: billing problems come here too
  if (rest === '/help' || rest.startsWith('/help/')) return true;
  if (!access?.manage) return false;
  if (rest === '/subscription' || rest.startsWith('/subscription/'))
    return true;
  if (rest === '/my-profile' || rest.startsWith('/my-profile/')) return true;
  return (
    Boolean(access.reports) &&
    (rest === '/reports' || rest.startsWith('/reports/'))
  );
};

// Same rules the sidebar has always used: admin role, plus the menu's access
// level (or super admin / All_Access). Items with no requiredAccess show for
// admins who have at least one access level granted.
//
// No plan in force (user.plan.access, from the server): only Reports during the grace days, for
// those who manage the subscription (they reach it under My Profile). Everyone else sees the
// "subscription needed" screen.
export const canSeeMenu = (user, menu) => {
  if (!user || user.role !== 'admin') return false;
  if (menu.superAdminOnly && !user.superAdmin) return false;
  if (menu.nonSuperAdminOnly && user.superAdmin) return false;

  const access = user.plan?.access;
  if (access && access.status !== 'active') {
    if (menu.name !== 'reports' || !access.reports) return false;
  }

  const granted = (user.accessLevel || []).filter((a) => a.accessGranted);
  return (
    granted.some(
      (a) => !menu.requiredAccess || a.accessName === menu.requiredAccess
    ) ||
    user.superAdmin ||
    (user.accessLevel || []).some((a) => a.accessName === 'All_Access')
  );
};

export const userRoleLabel = (user) => {
  if (user?.superAdmin) return 'Super Admin';
  if (user?.role) return user.role.charAt(0).toUpperCase() + user.role.slice(1);
  return '';
};
