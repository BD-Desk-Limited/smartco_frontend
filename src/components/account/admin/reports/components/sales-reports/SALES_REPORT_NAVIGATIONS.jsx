// Tabs of the Sales Performance report. `ready: false` tabs show a "coming soon" note until built.
import TotalSales from './total-sales/TotalSales';
import ScheduledOrders from './scheduled-orders-report/ScheduledOrders';
import DailySales from './daily-sales/DailySales';
import SalesByProduct from './sales-by-products/SalesByProduct';
import ItemSalesBreakdown from './item-sales-breakdown/ItemSalesBreakdown';
import SalesDetails from './sales-details/SalesDetails';
import SalesByPaymentType from './sales-by-payment-types/SalesByPaymentType';
import HourlySales from './sales-by-hour/HourlySales';
import SalesBySeller from './sales-by-seller/SalesBySeller';
import SalesByShift from './sales-by-shift/SalesByShift';
import SalesByMonth from './sales-by-month/SalesByMonth';
import SalesByCategory from './sales-by-product-category/SalesByCategory';
import SalesByBranch from './sales-by-branches/SalesByBranch';
import CustomerSales from './sales-by-customer/CustomerSales';
import BasketAnalysis from './basket-analysis/BasketAnalysis';

// `feature`: a plan feature; the tab only shows when the company's plan has it (plan.has, see
// visibleSalesReportNavs). Which plans have which features is decided on the server only.
export const SALES_REPORT_NAVS_MAP = [
  {
    name: 'total-sales',
    label: 'Total Sales',
    ready: true,
    toggles: ['tax', 'discounts'], // Gross/Net and before/after cash discounts (commons/BasisToggles)
    component: TotalSales,
  },
  {
    name: 'scheduled-orders',
    feature: 'scheduled_orders', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Scheduled Orders',
    ready: true,
    component: ScheduledOrders,
  },
  {
    name: 'sales-by-payment-type',
    feature: 'all_sales_reports', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Sales by Payment Type',
    ready: true,
    // no Gross/Net or discount switches: the figures are what customers actually paid
    component: SalesByPaymentType,
    filterPanel: ['exclude'],
  },
  {
    name: 'hourly-sales',
    label: 'Hourly Sales',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'], // no empty-days option: hours add up every day of the period
    component: HourlySales,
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
    name: 'sales-by-month',
    feature: 'all_sales_reports', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Monthly Sales',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'], // no empty-days option: per trading day already leaves those out
    component: SalesByMonth,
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
    // the items (materials) sales took from the stock, to reconcile it (no compare or tax basis)
    name: 'item-sales-breakdown',
    label: 'Item Sales Breakdown',
    ready: true,
    component: ItemSalesBreakdown,
    filterPanel: ['exclude'],
  },
  {
    // the choices made under each product, added up (no compare or tax basis)
    name: 'sales-details',
    feature: 'all_sales_reports', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Sales Details',
    ready: true,
    component: SalesDetails,
    filterPanel: ['exclude'],
  },
  {
    name: 'sales-by-seller',
    feature: 'all_sales_reports', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Sales by Seller',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'],
    component: SalesBySeller,
  },
  // plan feature: shown locked (an upgrade hint) unless the company's plan has shifts
  {
    // each shift opened in the period, with all its sales (no compare, no Filters panel)
    name: 'sales-by-shift',
    label: 'Sales by Shift',
    ready: true,
    feature: 'shifts',
    toggles: ['tax', 'discounts'],
    component: SalesByShift,
  },
  {
    name: 'sales-by-category',
    feature: 'all_sales_reports', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Sales by Product Category',
    ready: true,
    toggles: ['tax'], // as Sales by Product: products carry no share of a sale's discount
    filterPanel: ['exclude'],
    component: SalesByCategory,
  },
  {
    name: 'sales-by-branch',
    feature: 'all_sales_reports', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Sales by Branches',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'],
    component: SalesByBranch,
  },
  {
    name: 'customer-sales',
    feature: 'all_sales_reports', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Customer Sales',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'],
    component: CustomerSales,
  },
  {
    name: 'basket-analysis',
    feature: 'all_sales_reports', // plan feature (configs/PLAN_AND_FEATURES.js on the server)
    label: 'Basket Analysis',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'],
    component: BasketAnalysis,
  },
];
