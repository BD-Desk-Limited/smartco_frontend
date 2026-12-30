import {
  FaWindows,
  FaMoneyCheckAlt,
  FaBlender,
  FaChartLine,
  FaShippingFast,
  FaExchangeAlt,
  FaUsers,
  FaBoxOpen,
  FaTrashAlt,
  FaCubes,
  FaUserTag,
  FaUserCircle,
  FaUserClock,
  FaReceipt,
  FaStore,
  FaTv,
} from 'react-icons/fa';

export const MANAGER_BASE_PATH = '/pages/account/manager';

// The manager's pages: one list for the desktop sidebar and the phone bottom bar.
// `link` is relative to MANAGER_BASE_PATH. A manager has no access levels of their own: what they see
// comes from manager routes on the server, scoped to the branches they are assigned to.
export const MANAGER_MENU = [
  {
    name: 'dashboard',
    Icon: FaWindows,
    ActiveIcon: FaWindows,
    link: '',
    label: 'Dashboard',
    shortLabel: 'Home',
    mobileTab: true,
  },
  {
    name: 'cash-reconciliation',
    Icon: FaMoneyCheckAlt,
    ActiveIcon: FaMoneyCheckAlt,
    link: '/cash-reconciliation',
    label: 'Cash reconciliation',
    shortLabel: 'Banking',
    feature: 'cash_reconciliation', // plan feature: shown with a lock without it
    mobileTab: true,
    description:
      'Declare what was banked each day, with proof of payment, for finance to approve.',
  },
  {
    name: 'conversions',
    Icon: FaBlender,
    ActiveIcon: FaBlender,
    link: '/conversions',
    label: 'Conversions',
    shortLabel: 'Make',
    feature: 'production',
    mobileTab: true,
    description:
      'Record what was made from ingredients: they come off the stock and what was made is added.',
  },
  {
    name: 'reports',
    Icon: FaChartLine,
    ActiveIcon: FaChartLine,
    link: '/reports',
    label: 'Reports',
    shortLabel: 'Reports',
    mobileTab: true,
    description:
      'Sales and inventory reports for your branches: sales, stock levels, conversions and more.',
  },
  {
    name: 'waste',
    Icon: FaTrashAlt,
    ActiveIcon: FaTrashAlt,
    link: '/waste',
    label: 'Waste',
    shortLabel: 'Waste',
    description:
      'Record stock lost (expired, spoiled, damaged, missing), and approve what staff recorded.',
  },
  {
    name: 'my-shifts',
    Icon: FaUserClock,
    ActiveIcon: FaUserClock,
    link: '/my-shifts',
    label: 'My shifts',
    shortLabel: 'Shifts',
    description:
      'Turn shifts on, open shifts with your staff, end and open sales, and close them.',
  },
  {
    name: 'my-staffs',
    Icon: FaUserTag,
    ActiveIcon: FaUserTag,
    link: '/my-staffs',
    label: 'My staffs',
    shortLabel: 'Staff',
    feature: 'staff_positions',
    description:
      'Choose where each of your staff works: the till, or a production station.',
  },
  {
    // only for managers an admin gave the Expenses permission (managerMenuFor)
    name: 'expenses',
    Icon: FaReceipt,
    ActiveIcon: FaReceipt,
    link: '/expenses',
    label: 'Indirect costs',
    shortLabel: 'Indirect costs',
    requiredAccess: 'Expenses_Management',
    description:
      'Record the indirect costs of your branches: rent, salaries, light, fuel and more.',
  },
  // the admin screens a manager shares (utilities/accountArea.jsx): their branches only
  {
    name: 'purchases-and-supply',
    Icon: FaShippingFast,
    ActiveIcon: FaShippingFast,
    link: '/purchases',
    label: 'Purchases and supply',
    shortLabel: 'Purchases',
    description: 'Record what your branches bought, and see past purchases.',
  },
  {
    name: 'inter-branch-transfers',
    Icon: FaExchangeAlt,
    ActiveIcon: FaExchangeAlt,
    link: '/inter-branch-transfers',
    label: 'Stock transfers',
    shortLabel: 'Transfers',
    feature: 'transfers',
    description:
      'Send stock to another branch, and accept what is sent to yours.',
  },
  {
    name: 'my-customers',
    Icon: FaUsers,
    ActiveIcon: FaUsers,
    link: '/my-customers',
    label: 'My customers',
    shortLabel: 'Customers',
    description: 'Your branches’ customers, customer groups and messages.',
  },
  {
    name: 'my-products',
    Icon: FaBoxOpen,
    ActiveIcon: FaBoxOpen,
    link: '/product-management',
    label: 'My products',
    shortLabel: 'Products',
    description:
      'See the products, and choose which are sold at your branches (the sales point follows).',
  },
  {
    name: 'online-store',
    Icon: FaStore,
    ActiveIcon: FaStore,
    link: '/online-store',
    label: 'Online store',
    shortLabel: 'Store',
    feature: 'online_store',
    description:
      'Your branches’ store in the customer app: what is listed, and the link to share with customers.',
  },
  {
    name: 'screens',
    Icon: FaTv,
    ActiveIcon: FaTv,
    link: '/screens',
    label: 'Screens',
    feature: 'self_service',
    mobileTab: false, // under More on phones
    description:
      'Sign in the kitchen screen, self-service kiosk and waiting screen at your branch with a code.',
  },
  {
    name: 'my-materials',
    Icon: FaCubes,
    ActiveIcon: FaCubes,
    link: '/manage-materials',
    label: 'My materials',
    shortLabel: 'Materials',
    description:
      'See the materials, and add pack sizes for what your branches buy (e.g. on the open market).',
  },
  {
    name: 'my-profile',
    Icon: FaUserCircle,
    ActiveIcon: FaUserCircle,
    link: '/my-profile',
    label: 'My profile',
    shortLabel: 'Profile',
    mobileTab: false, // under More on phones
    description:
      'Your sales point PIN (to use the sales point), password, sign-in codes and sessions.',
  },
];

// the items this manager may open: an item with requiredAccess needs that permission
export const managerMenuFor = (user) =>
  MANAGER_MENU.filter(
    (menu) =>
      !menu.requiredAccess ||
      (user?.accessLevel || []).some(
        (a) => a.accessGranted && a.accessName === menu.requiredAccess
      )
  );

export const managerMenuHref = (menu) => `${MANAGER_BASE_PATH}${menu.link}`;

// which menu item a URL belongs to (null for pages with no menu item)
export const managerMenuNameForPath = (pathname = '') => {
  const rest = pathname.replace(MANAGER_BASE_PATH, '').replace(/\/+$/, '');
  if (rest === '') return 'dashboard';
  const match = MANAGER_MENU.find(
    (menu) =>
      menu.link && (rest === menu.link || rest.startsWith(`${menu.link}/`))
  );
  return match ? match.name : null;
};

export const managerRoleLabel = (user) => {
  if (user?.superAdmin) return 'Super Admin';
  if (user?.role) return user.role.charAt(0).toUpperCase() + user.role.slice(1);
  return '';
};
