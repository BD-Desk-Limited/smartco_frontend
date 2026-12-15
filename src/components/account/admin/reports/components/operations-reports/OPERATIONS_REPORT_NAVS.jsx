// Tabs of the Operations reports (the shared report screen: commons/Reports with navs).
import SpeedOfService from './speed-of-service/SpeedOfService';
import PendingOrders from './pending-orders/PendingOrders';
import Voids from './voids/Voids';
import StaffingByHour from './staffing/StaffingByHour';
import ProductProjection from './projection/ProductProjection';

// `feature`: a plan feature (configs/PLAN_AND_FEATURES.js on the server). The operations reports
// are 'operational_reports' (Plus), Voids is 'void_reports' (Pro), Product projection is
// 'production_planning' (Pro); the Shift filter needs Pro
// ('shifts').
export const OPERATIONS_REPORT_NAVS_MAP = [
  {
    name: 'speed-of-service',
    feature: 'operational_reports',
    label: 'Speed of Service',
    ready: true,
    component: SpeedOfService,
    toggles: [], // times, not money
    shiftFilter: true,
  },
  {
    // parked orders and what became of them (the till's log)
    name: 'pending-orders',
    feature: 'operational_reports',
    label: 'Pending Orders',
    ready: true,
    component: PendingOrders,
    toggles: [],
    shiftFilter: true,
  },
  {
    // cashiers selling each hour against what the hour needed (at most 92 days)
    name: 'staffing-by-hour',
    feature: 'operational_reports',
    label: 'Staffing by Hour',
    ready: true,
    component: StaffingByHour,
    toggles: [],
    shiftFilter: true,
  },
  {
    // what was taken off orders at the till before payment (the till's log)
    name: 'voids',
    feature: 'void_reports',
    label: 'Voids',
    ready: true,
    component: Voids,
    toggles: [],
    shiftFilter: true,
  },
  {
    // the coming days: what will sell, what to make and by when, what is short; published for
    // production staff (one branch, its own days: no period or shift filter)
    name: 'product-projection',
    feature: 'production_planning',
    label: 'Product Projection',
    ready: true,
    component: ProductProjection,
    toggles: [],
    noPeriod: true,
  },
];
