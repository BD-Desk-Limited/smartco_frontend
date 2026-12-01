// Tabs of the Sales Performance report. `ready: false` tabs show a "coming soon" note until built.
import TotalSales from './total-sales/TotalSales';
import ScheduledOrders from './scheduled-orders-report/ScheduledOrders';
import DailySales from './daily-sales/DailySales';
import SalesByProduct from './sales-by-products/SalesByProduct';
import SalesByPaymentType from './sales-by-payment-types/SalesByPaymentType';
import HourlySales from './sales-by-hour/HourlySales';
import SalesBySeller from './sales-by-seller/SalesBySeller';
import SalesByMonth from './sales-by-month/SalesByMonth';
import SalesByCategory from './sales-by-product-category/SalesByCategory';
import SalesByBranch from './sales-by-branches/SalesByBranch';
import CustomerSales from './sales-by-customer/CustomerSales';
import BasketAnalysis from './basket-analysis/BasketAnalysis';

// `feature`: a plan feature; the tab only shows when the company's plan has it (plan.has, see
// visibleSalesReportNavs). Which plans have which features is decided on the server only.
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
    name: 'sales-by-payment-type',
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
    name: 'sales-by-seller',
    label: 'Sales by Seller',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'],
    component: SalesBySeller,
  },
  // plan feature: hidden unless the company's plan has shifts
  {
    name: 'sales-by-shift',
    label: 'Sales by Shift',
    ready: false,
    feature: 'shifts',
  },
  {
    name: 'sales-by-category',
    label: 'Sales by Product Category',
    ready: true,
    toggles: ['tax'], // as Sales by Product: products carry no share of a sale's discount
    filterPanel: ['exclude'],
    component: SalesByCategory,
  },
  {
    name: 'sales-by-branch',
    label: 'Sales by Branches',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'],
    component: SalesByBranch,
  },
  {
    name: 'customer-sales',
    label: 'Customer Sales',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'],
    component: CustomerSales,
  },
  {
    name: 'basket-analysis',
    label: 'Basket Analysis',
    ready: true,
    toggles: ['tax', 'discounts'],
    filterPanel: ['exclude'],
    component: BasketAnalysis,
  },
];

// the tabs this company's plan includes. has: plan.has from usePlan() (utilities/planFeatures)
export const visibleSalesReportNavs = (has) =>
  SALES_REPORT_NAVS.filter((nav) => !nav.feature || has(nav.feature));
