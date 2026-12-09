// Tabs of the Profit reports (same screen as the Inventory reports: InventoryReports with navs).
import PackagingReport from './packaging/PackagingReport';

export const PROFIT_REPORT_NAVS_MAP = [
  {
    name: 'packaging',
    feature: 'profit_reports',
    label: 'Packaging',
    ready: true,
    component: PackagingReport,
    toggles: ['tax', 'discounts'], // profit on sales Net/Gross, after/before cash discounts
  },
];
