// Tabs of the Staff reports (the shared report screen: commons/Reports with navs). All on Pro,
// one plan feature: 'staff_reports' (configs/PLAN_AND_FEATURES.js on the server).
import CashierScorecard from './cashier-scorecard/CashierScorecard';
import ProductionScorecard from './production-scorecard/ProductionScorecard';
import CustomerRegistrations from './customer-registrations/CustomerRegistrations';

export const STAFF_REPORT_NAVS_MAP = [
  {
    // every cashier against the branch median: an overall score and flags
    name: 'cashier-scorecard',
    feature: 'staff_reports',
    label: 'Cashier Scorecard',
    ready: true,
    component: CashierScorecard,
    toggles: ['tax', 'discounts'],
    shiftFilter: true,
  },
  {
    // everyone who recorded production: accuracy, waste, on time, rejections, expiry, counts
    name: 'production-scorecard',
    feature: 'staff_reports',
    label: 'Production Scorecard',
    ready: true,
    component: ProductionScorecard,
  },
  {
    // who brings in customers who come back (ranked), and a watch list of patterns to check
    name: 'customer-registrations',
    feature: 'staff_reports',
    label: 'Customer Registrations',
    ready: true,
    component: CustomerRegistrations,
  },
];
