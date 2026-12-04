// Tabs of the Inventory reports. `ready: false` tabs show a "coming soon" note until built.
import MaterialStockLevels from './material-stock-levels/MaterialStockLevels';
import MaterialConversions from './material-conversions/MaterialConversions';
import WasteAndLosses from './waste-and-losses/WasteAndLosses';
import StockReconciliation from './stock-reconciliation/StockReconciliation';
import StockMovements from './stock-movements/StockMovements';

export const INVENTORY_REPORT_NAVS_MAP = [
  {
    name: 'material-stock-levels',
    label: 'Material Stock Levels',
    ready: true,
    component: MaterialStockLevels,
  },
  {
    name: 'stock-reconciliation',
    label: 'Stock Reconciliation',
    ready: true,
    component: StockReconciliation,
  },
  {
    name: 'stock-movements',
    label: 'Stock Movements',
    ready: true,
    component: StockMovements,
  },
  {
    name: 'material-conversions',
    label: 'Material Conversions',
    ready: true,
    component: MaterialConversions,
  },
  {
    name: 'waste-and-losses',
    label: 'Waste and Losses',
    ready: true,
    component: WasteAndLosses,
  },
];
