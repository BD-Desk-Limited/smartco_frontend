// Tabs of the Profit reports (same screen as the Inventory reports: InventoryReports with navs).
import GrossProfit from './gross-profit/GrossProfit';
import ProfitBridge from './profit-bridge/ProfitBridge';
import MenuEngineering from './menu-engineering/MenuEngineering';
import PriceChanges from './price-changes/PriceChanges';
import MarginForecast from './margin-forecast/MarginForecast';
import ProductComparison from './product-comparison/ProductComparison';
import PricingCheck from './pricing-check/PricingCheck';
import PackagingReport from './packaging/PackagingReport';
import RewardsCost from './rewards/RewardsCost';
import NetProfit from './net-profit/NetProfit';

// `feature`: a plan feature (configs/PLAN_AND_FEATURES.js on the server); none = every plan.
// Gross Profit is on every plan, the Profit Bridge is Plus; the deeper reports are 'profit_reports'
// (Pro); Menu Engineering, Price-change impact, Margin forecast, Product comparison and Pricing
// check are 'profit_insights' (Premium).
export const PROFIT_REPORT_NAVS_MAP = [
  {
    name: 'gross-profit',
    label: 'Gross Profit',
    ready: true,
    component: GrossProfit,
    toggles: ['tax', 'discounts'], // sales Net/Gross, after/before cash discounts
    shiftFilter: true, // the Shift filter (Pro: shifts)
  },
  {
    // gross profit less the expenses (EBITDA, EBIT, net profit, break-even)
    name: 'net-profit',
    feature: 'profit_reports',
    label: 'Net Profit',
    ready: true,
    component: NetProfit,
    toggles: [], // net sales after discounts, as Gross Profit's profit
  },
  {
    name: 'packaging',
    feature: 'profit_reports',
    label: 'Packaging',
    ready: true,
    component: PackagingReport,
    toggles: ['tax', 'discounts'], // profit on sales Net/Gross, after/before cash discounts
  },
  {
    name: 'rewards',
    feature: 'profit_reports',
    label: 'Rewards & Discounts',
    ready: true,
    component: RewardsCost,
    toggles: [], // always net sales: discounts are what is being measured
  },
  {
    name: 'profit-bridge',
    feature: 'profit_bridge',
    label: 'Profit Bridge',
    ready: true,
    component: ProfitBridge,
    toggles: ['tax', 'discounts'],
    shiftFilter: true,
  },
  {
    name: 'menu-engineering',
    feature: 'profit_insights',
    label: 'Menu Engineering',
    ready: true,
    component: MenuEngineering,
    toggles: ['tax', 'discounts'],
    shiftFilter: true,
  },
  {
    name: 'price-changes',
    feature: 'profit_insights',
    label: 'Price-change Impact',
    ready: true,
    component: PriceChanges,
    toggles: [], // margins on net sales, after cash discounts (the price before tax moves)
  },
  {
    name: 'margin-forecast',
    feature: 'profit_insights',
    label: 'Margin Forecast',
    ready: true,
    component: MarginForecast,
    toggles: ['tax', 'discounts'],
    noPeriod: true, // always next month, from the last 8 weeks
  },
  {
    name: 'product-comparison',
    feature: 'profit_insights',
    label: 'Product Comparison',
    ready: true,
    component: ProductComparison,
    toggles: ['tax', 'discounts'],
  },
  {
    name: 'pricing-check',
    feature: 'profit_insights',
    label: 'Pricing Check',
    ready: true,
    component: PricingCheck,
    toggles: [],
    noPeriod: true, // today's prices and costs; sales of the last 28 days
  },
];
