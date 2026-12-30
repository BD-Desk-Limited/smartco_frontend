// Tabs of the Online Store Reports (the shared report screen: commons/Reports with navs). On Pro,
// with the online store: 'online_store' (configs/PLAN_AND_FEATURES.js on the server).
import OnlineSales from './online-sales/OnlineSales';
import CustomerProblems from './customer-problems/CustomerProblems';

export const ONLINE_STORE_REPORT_NAVS_MAP = [
  {
    // orders paid in the SmartCo customer app: money, collected / refunded, branches, products
    name: 'online-sales',
    feature: 'online_store',
    label: 'Online Sales',
    ready: true,
    component: OnlineSales,
  },
  {
    // problems customers reported to SmartCo customer care about online orders, and SmartCo's reply
    name: 'customer-problems',
    feature: 'online_store',
    label: 'Customer Problems',
    ready: true,
    component: CustomerProblems,
  },
];
