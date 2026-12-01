// `feature`: a plan feature; the tab only shows when the company's plan has it (plan.has, see
// visibleSalesReportNavs). Which plans have which features is decided on the server only.
export const SALES_REPORT_NAVS_MAP = [
  {
    name: 'material-stock-levels',
    label: 'Material Stock Levels',
    ready: true,
    toggles: ['tax', 'discounts'], // Gross/Net and before/after cash discounts (commons/BasisToggles)
    component: TotalSales,
  },
  {
    name: 'stock-movements',
    label: 'Stock Movements',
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
  // plan feature: shown locked (an upgrade hint) unless the company's plan has shifts
  {
    name: 'shift-stock-movements',
    label: 'Shift Stock Movements',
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
