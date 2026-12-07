// Tabs of the Inventory reports. `ready: false` tabs show a "coming soon" note until built.
// `feature`: a plan feature; without it the tab shows locked, with an upgrade hint.
import MaterialStockLevels from './material-stock-levels/MaterialStockLevels';
import MaterialConversions from './material-conversions/MaterialConversions';
import WasteAndLosses from './waste-and-losses/WasteAndLosses';
import StockReconciliation from './stock-reconciliation/StockReconciliation';
import StockMovements from './stock-movements/StockMovements';
import ShiftVariances from './shift-variances/ShiftVariances';

export const INVENTORY_REPORT_NAVS_MAP = [
  {
    name: 'material-stock-levels',
    label: 'Material Stock Levels',
    ready: true,
    component: MaterialStockLevels,
  },
  {
    name: 'stock-reconciliation',
    feature: 'stock_takes',
    label: 'Stock Reconciliation',
    ready: true,
    component: StockReconciliation,
  },
  {
    name: 'stock-movements',
    feature: 'stock_reports',
    label: 'Stock Movements',
    ready: true,
    component: StockMovements,
  },
  {
    name: 'material-conversions',
    feature: 'production',
    label: 'Material Conversions',
    ready: true,
    component: MaterialConversions,
  },
  {
    name: 'waste-and-losses',
    feature: 'stock_reports',
    label: 'Waste and Losses',
    ready: true,
    component: WasteAndLosses,
  },
  {
    // what the shift counts at the work stations found, across the shifts closed in the period
    name: 'shift-variances',
    feature: 'shifts',
    label: 'Shift Variances',
    ready: true,
    component: ShiftVariances,
  },
];
