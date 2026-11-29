// Tabs of the Sales Performance report. `ready: false` tabs show a "coming soon" note until built.
import TotalSales from './total-sales/TotalSales';
import ScheduledOrders from './scheduled-orders-report/ScheduledOrders';
import DailySales from './daily-sales/DailySales';
import SalesByProduct from './sales-by-products/SalesByProduct';
import SalesByPaymentType from './sales-by-payment-types/SalesByPaymentType';
import { hasFeature } from '@/utilities/planFeatures';

// `feature`: a higher-plan feature; the tab only shows when hasFeature(feature) (see visibleSalesReportNavs).
export const SALES_REPORT_NAVS = [
  {
    name: 'total-sales',
    label: 'Total Sales',
    ready: true,
    toggles: ['tax', 'discounts'], // Gross/Net and before/after cash discounts (commons/BasisToggles)
    component: TotalSales,
  },
  {
    name: 'scheduled-orders',
    label: 'Scheduled Orders',
    ready: true,
    component: ScheduledOrders,
  },
  {
    name: 'daily-sales',
    label: 'Daily Sales',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude', 'emptyDays'], // Filters panel sections (commons/ReportFilterPanel)
    component: DailySales,
  },
  {
    name: 'sales-by-product',
    label: 'Sales by Product',
    ready: true,
    toggles: ['tax'], // products carry no share of a sale's discount
    component: SalesByProduct,
    filterPanel: ['exclude'],
  },
  {
    name: 'sales-by-payment-type',
    label: 'Sales by Payment Type',
    ready: true,
    // no Gross/Net or discount switches: the figures are what customers actually paid
    component: SalesByPaymentType,
    filterPanel: ['exclude'],
  },
  { name: 'sales-by-seller', label: 'Sales by Seller', ready: false },

  { name: 'sales-by-month', label: 'Sales by Month', ready: false },
  // Plus plan: hidden until the company's plan has shifts (utilities/planFeatures)
  {
    name: 'sales-by-shift',
    label: 'Sales by Shift',
    ready: false,
    feature: 'shifts',
  },
  {
    name: 'sales-by-category',
    label: 'Sales by Product Category',
    ready: false,
  },
  { name: 'sales-by-branch', label: 'Sales by Branches', ready: false },
];

// the tabs this company's plan includes
export const visibleSalesReportNavs = () =>
  SALES_REPORT_NAVS.filter((nav) => !nav.feature || hasFeature(nav.feature));
