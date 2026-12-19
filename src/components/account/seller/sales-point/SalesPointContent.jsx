import React, { useState } from 'react';
import { useNotification } from '@/contexts/notificationContext';
import { logTillEvent } from '@/utilities/tillEventLog';
import SalesPointProducts from './sales-items/SalesPointProducts';
import { fetchProductsFromAPI } from './productFetchManagement';
import Cart from './cart/Cart';
import Payment from './payment/Payment';
import { useShift } from './shift-management/ShiftContext';
import { useNow } from './shift-management/useNow';

const SalesPointContent = ({
  mode,
  activeMenuItem,
  setActiveMenuItem,
  lightThemeStyle,
  darkThemeStyle,
  loading,
  setLoading,
  selectedProduct,
  quantity,
  setQuantity,
  setSelectedProduct,
  error,
  products,
  setProducts,
  filterRef,
  filterValue,
  searchRef,
  searchTerm,
  scanMode,
  setScanMode,
  cart,
  setCart,
  setShowReceipt,
  pendingOrders,
  handleCheckout,
  setPendingOrders,
  MAX_ALLOWED_PENDING_ORDERS,
  handleAddToCart,
  workBranch,
  workBranchKey,
}) => {
  const { showNotification } = useNotification();
  const shiftState = useShift();
  const now = useNow(5000);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [productCategories, setProductCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [refreshingProducts, setRefreshingProducts] = useState(false);
  const [scannedId, setScannedId] = React.useState('');
  const searchCustomerRef = React.useRef(null);

  React.useEffect(() => {
    if (
      workBranch &&
      (activeMenuItem === 'sales-items' || activeMenuItem === 'cart')
    ) {
      setScanMode(true);
    }
  }, [activeMenuItem, setScanMode, workBranch]);

  // Filter products based on search term and selected filter
  React.useEffect(() => {
    const filtered = products.filter((product) => {
      const matchesSearch =
        searchTerm === '' ||
        (product.name + product.description + product.category)
          .toLowerCase()
          .includes(searchTerm.toLowerCase()); // Check if search term matches name or description
      const matchesFilter =
        filterValue?.toLowerCase() === 'all products' ||
        product.availabilityStatus?.toLowerCase() ===
          filterValue?.toLowerCase();
      const matchesCategory =
        selectedCategory === 'All' || product.category === selectedCategory;

      return matchesSearch && matchesFilter && matchesCategory;
    });

    const filteredCategories = [
      ...new Set(filtered.map((product) => product.category)),
    ];
    setProductCategories(filteredCategories);
    setFilteredProducts(filtered);
  }, [searchTerm, filterValue, products, selectedCategory]);

  const handleRefreshProducts = async () => {
    try {
      //if offline, don't attempt to fetch and just show error notification
      if (!navigator.onLine) {
        showNotification(
          'warning',
          'You are offline',
          'You are currently working offline. Please connect back online to refresh products.',
          4000
        );
        return;
      }

      setRefreshingProducts(true);
      setLoading(true);

      const refreshedProducts = await fetchProductsFromAPI(workBranch?._id);
      setProducts(refreshedProducts || []);
    } catch (error) {
      console.error('Error refreshing products:', error);
      showNotification(
        'error',
        'Refresh Failed',
        'Failed to refresh products. Please try again later.',
        4000
      );
    } finally {
      setLoading(false);
      setRefreshingProducts(false);
    }
  };

  //listen for barcode scanner
  const handleScan = (e) => {
    if (e.key === 'Enter') {
      const code = scannedId.trim();
      const product = code ? products.find((p) => p.barcode === code) : null;
      // say why nothing was added, so a missed scan is not mistaken for a sale
      if (code && !product) {
        showNotification(
          'error',
          'Product not found',
          `No product here has the barcode ${code}. Check that it is on this product and sold in this branch.`,
          4000
        );
      } else if (product && selectedProduct) {
        showNotification(
          'error',
          'Finish this item first',
          `Add or close ${selectedProduct.name || 'the open product'} before scanning ${product.name || 'another one'}.`,
          4000
        );
      }
      if (product && !selectedProduct) {
        // nothing to choose (no components at the till, e.g. packaging only), or one fixed choice
        const nothingToChoose = !product.components?.length;
        const noOptions =
          nothingToChoose ||
          (product.components.length === 1 &&
            product.components[0]?.materialChoices?.length === 1);

        const singleChoice = product.components?.[0]?.materialChoices?.[0];

        if (noOptions) {
          handleAddToCart(
            product,
            nothingToChoose ? [] : [singleChoice],
            quantity
          );
          setActiveMenuItem('cart');
        } else {
          setSelectedProduct(product);
          setActiveMenuItem('sales-items');
        }
      }
      setScannedId('');
    }
  };

  // Handle pending order
  const handlePendOrder = () => {
    // create a unique ID for the pending order using timestamp and random string
    const orderId = `ID-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    if (cart?.items?.length > 0) {
      if (pendingOrders?.length >= MAX_ALLOWED_PENDING_ORDERS) {
        showNotification(
          'error',
          'Limit Reached',
          'You have reached the maximum limit of 5 pending orders. Please complete or clear existing pending orders before creating new ones.',
          4000
        );
        return;
      }
      logTillEvent('parked', {
        cart: { ...cart, orderId: cart?.orderId || orderId },
      });
      setPendingOrders((prev) => [
        {
          ...cart,
          orderId: cart?.orderId || orderId,
          pendTime: cart?.pendTime || new Date().toISOString(),
        },
        ...prev,
      ]);
      setCart({ items: [] }); // Clear cart after creating pending order

      // Show success notification
      showNotification(
        'success',
        'Order Pending',
        `${cart?.items?.length} item(s) saved as pending order`,
        3000
      );
    } else {
      showNotification('error', 'No Items in Cart', ' ', 3000);
    }
  };

  const SHARED_PROPS = {
    scanMode,
    setScanMode,
    handleScan,
    scannedId,
    setScannedId,
    searchRef,
    filterRef,
    searchCustomerRef,
    products,
    filteredProducts,
    selectedProduct,
    setSelectedProduct,
    quantity,
    setQuantity,
    productCategories,
    setProductCategories,
    selectedCategory,
    setSelectedCategory,
    handleRefreshProducts,
    refreshingProducts,
    loading,
    error,
    mode,
    lightThemeStyle,
    darkThemeStyle,
    activeMenuItem,
    cart,
    setCart,
    setShowReceipt,
    handlePendOrder,
    handleCheckout,
    workBranch,
    setActiveMenuItem,
    handleAddToCart,
    workBranchKey,
  };

  // map active menu item to content component - if no match, default to sales point products to allow dynamic switching between numerous stages of sales point without losing state of products, cart, etc
  const CONTENT_COMPONENT_MAP = {
    'sales-items': SalesPointProducts,
    cart: Cart,
    payment: Payment,
  };

  const ActiveContentComponent =
    CONTENT_COMPONENT_MAP[activeMenuItem] || SalesPointProducts;
  // shifts on at the branch: the products are greyed out when new sales cannot start (no shift, or
  // its sales closed); the cart, payment and pending orders still finish
  const showsProducts = ActiveContentComponent === SalesPointProducts;
  const blocked = showsProducts && !shiftState.canAdd(now);

  return (
    <div className="h-full w-full flex flex-col relative">
      {/* Sales point products */}
      <div className="flex-1 p-4">
        <div className="w-full h-full rounded-md p-4 relative">
          {/* Dynamically render the active content component based on the selected menu item */}
          <div
            className={`relative h-full ${blocked ? 'pointer-events-none' : ''}`}
          >
            <div className={blocked ? 'opacity-30 grayscale h-full' : 'h-full'}>
              <ActiveContentComponent {...SHARED_PROPS} />
            </div>
          </div>
          {blocked && (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <div className="max-w-sm rounded-xl bg-white/95 text-text-black p-5 text-center shadow-lg flex flex-col gap-2">
                <p className="font-semibold">
                  {shiftState.shift
                    ? `Sales are closed on ${shiftState.shift.name}`
                    : 'You are not on a shift'}
                </p>
                <p className="text-sm text-text-gray">
                  {shiftState.shift
                    ? 'Finish the order in hand and pending orders. New sales start when a manager opens sales again.'
                    : 'Shifts are on at this branch. Ask your manager to put you on an open shift.'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SalesPointContent;
