import React, { useMemo } from 'react';
import HeadBar from './HeadBar';
import Footer from './Footer';
import { motion } from 'framer-motion';
import { useSalesPoint } from '@/contexts/salesPointContext';
import { useAuth } from '@/contexts/authContext';
import { useNotification } from '@/contexts/notificationContext';
import { useShift } from './shift-management/ShiftContext';
import SalesPointContent from './SalesPointContent';
import PendingOrder from './pending-order/PendingOrder';
import { loadProducts } from './productFetchManagement';
import SelectedProductCard from './sales-items/SelectedProductCard';
import { FaTimes } from 'react-icons/fa';
import SubHeadbar from './SubHeadbar';
import SalesPointNotification from './notifications/SalesPointNotification';
import ScheduledOrdersForToday from './scheduled-orders-for-today/ScheduledOrdersForToday';
import OnlineOrderAlerts from './scheduled-orders-for-today/OnlineOrderAlerts';
import SalesPointWaste from './waste/SalesPointWaste';
import SalesPointStockCount from './stock-count/SalesPointStockCount';
import SalesPointUnsynced from './SalesPointUnsynced';
import SuccessfullPaymentCard from './payment/SuccessfullPaymentCard';
import SalesPointCash from './cash/SalesPointCash';
import { setTillContext, startTillEventSync } from '@/utilities/tillEventLog';

const SalesPoint = ({
  mode,
  setMode,
  menuItems,
  activeMenuItem,
  setActiveMenuItem,
  lightThemeStyle,
  darkThemeStyle,
  style,
  workBranch,
  workBranchKey,
}) => {
  const { salesPointState, handleUpdateSalesPointState, loadingContext } =
    useSalesPoint();
  const { user, isLoading } = useAuth();
  const { notification, hideNotification, showNotification } =
    useNotification();
  // shifts on at the branch: new items only on a shift with sales open (or in the countdown)
  const shiftState = useShift();
  const hydratedFromContextRef = React.useRef(false);
  const [products, setProducts] = React.useState([]);
  const [selectedProduct, setSelectedProduct] = React.useState(null);
  const [selectedChoices, setSelectedChoices] = React.useState({}); //select options for products that have multiple option components
  const [cart, setCart] = React.useState({
    linkedCustomer: null,
    items: [],
  });
  const [showReceipt, setShowReceipt] = React.useState({
    success: false,
    order: null,
  });
  const [pendingOrders, setPendingOrders] = React.useState([]);
  const [quantity, setQuantity] = React.useState(1);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(null);
  const [userMenuDropdown, setUserMenuDropdown] = React.useState(false);
  const [openSelectProductComponents, setOpenSelectProductComponents] =
    React.useState(false);
  const [searchTerm, setSearchTerm] = React.useState('');
  const [filterValue, setFilterValue] = React.useState('All Products');
  const [scanMode, setScanMode] = React.useState(true);
  // online orders due soon (the Scheduled orders badge; OnlineOrderAlerts); attention: a "now"
  // order to accept (a red dot)
  const [onlineDue, setOnlineDue] = React.useState({
    count: 0,
    attention: false,
  });
  const onOnlineDue = React.useCallback(
    (count, attention) => setOnlineDue({ count, attention }),
    []
  );
  const filterRef = React.useRef(null);
  const searchRef = React.useRef(null);

  // Map sales point state keys to local state setters and current values.
  const SALES_POINT_STATE_BY_KEY = useMemo(
    () => ({
      cart: {
        value: cart,
        setValue: setCart,
      },
      pending_orders: {
        value: pendingOrders,
        setValue: setPendingOrders,
      },
    }),
    [cart, pendingOrders]
  );

  // the till's log (parks, returns, deletions, removals): who is selling, where, on which shift
  const sellerId = user?._id || user?.id || null;
  const shiftId = shiftState.shift?._id || null;
  const vatRate = workBranch?.taxBand?.rates?.[0]?.rate || 0;
  React.useEffect(() => {
    setTillContext({
      branch: workBranch?._id || null,
      seller: sellerId,
      shift: shiftId,
      vatRate,
    });
    startTillEventSync();
  }, [workBranch?._id, sellerId, shiftId, vatRate]);

  const MAX_ALLOWED_PENDING_ORDERS = 5; // Maximum number of pending orders allowed, can be adjusted as needed

  // Load products on component mount and whenever the sales point is reset.
  React.useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      setError(null);
      try {
        const loadedProducts = await loadProducts(workBranch._id, false);

        setProducts(loadedProducts);
      } catch (err) {
        setError('Failed to load products. Please try again later!!!');
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [workBranch?._id]);

  // Reset hydration marker when switching users to ensure fresh state is loaded.
  React.useEffect(() => {
    hydratedFromContextRef.current = false;
  }, [user?._id]);

  // Load persisted user sales point state once per user.
  React.useEffect(() => {
    if (
      isLoading ||
      loadingContext ||
      !user?._id ||
      hydratedFromContextRef.current
    )
      return;

    const existingSellerState = salesPointState?.find(
      (sellerState) => sellerState.seller === user?._id
    );

    if (existingSellerState?.states) {
      // Hydrate local state from persisted context state.
      Object.entries(existingSellerState.states).forEach(([key, value]) => {
        if (SALES_POINT_STATE_BY_KEY[key]) {
          SALES_POINT_STATE_BY_KEY[key].setValue(value);
        }
      });
    }

    hydratedFromContextRef.current = true;
  }, [
    isLoading,
    loadingContext,
    user?._id,
    salesPointState,
    SALES_POINT_STATE_BY_KEY,
  ]);

  // Sync local state changes into persisted context state.
  React.useEffect(() => {
    if (
      isLoading ||
      loadingContext ||
      !user?._id ||
      !hydratedFromContextRef.current
    )
      return;

    Object.entries(SALES_POINT_STATE_BY_KEY).forEach(([key, stateConfig]) => {
      handleUpdateSalesPointState(user._id, key, stateConfig.value);
    });
  }, [
    isLoading,
    loadingContext,
    user?._id,
    handleUpdateSalesPointState,
    SALES_POINT_STATE_BY_KEY,
  ]);

  const onClose = () => {
    setSelectedProduct(null);
    setSelectedChoices({});
    setQuantity(1);
    setOpenSelectProductComponents(false);
  };

  const handleAddToCart = (
    product,
    choices,
    quantity,
    isPromoOffer = false
  ) => {
    if (!shiftState.canAdd(Date.now())) {
      showNotification(
        'warning',
        shiftState.shift
          ? 'Sales are closed on this shift'
          : 'You are not on a shift',
        shiftState.shift
          ? 'Finish the order in hand and pending orders; new sales wait until a manager opens sales again.'
          : 'Ask your manager to put you on an open shift to sell.',
        4000
      );
      return;
    }
    // construct cart
    const newProduct = {
      cartItemId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      isPromo: isPromoOffer || false,
      product: product,
      quantity: quantity,
      choices: Object.entries(choices).map(([_, choice]) => ({
        choice: choice,
      })),
    };

    // check if product with same choices already exists in cart, if yes, increase quantity
    const existingInCart = cart?.items?.find((item) => {
      if (item.product._id !== newProduct.product._id) return false;

      const checkChoices = (whatToCheck) =>
        whatToCheck.choices
          ?.map((c) => c.choice?.material?._id)
          .sort()
          .join(',');

      const newChoices = checkChoices(newProduct);
      const existingChoices = checkChoices(item);
      return newChoices === existingChoices;
    });

    if (existingInCart) {
      const updatedQuantity = existingInCart.quantity + newProduct.quantity;

      // replace the existing item in cart with the updated one
      setCart((prev) => {
        const filteredItems = prev?.items?.filter(
          (item) => item !== existingInCart
        );
        return {
          ...prev,
          items: [
            { ...existingInCart, quantity: updatedQuantity },
            ...filteredItems,
          ],
        };
      });
    } else {
      setCart((prev) => ({
        ...prev,
        items: [...(prev?.items || []), newProduct],
      }));
    }
    // assign ID to cart
    const orderId = `ID-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    //mark the time when the first product was added, to track how long each transaction takes from start to finish
    if (!cart?.orderStartTime || !cart?.orderId) {
      setCart((prev) => ({
        ...prev,
        orderStartTime: prev.orderStartTime || new Date().toISOString(),
        orderId: prev.orderId || orderId,
      }));
    }
    onClose();
  };

  const handleCheckout = () => {
    setCart((prev) => ({
      ...prev,
      checkoutInitiatedAt: prev.checkoutInitiatedAt || new Date().toISOString(),
    }));
    setActiveMenuItem('payment');
  };

  const handleSelectComponents = () => {
    if (selectedProduct?.availabilityStatus !== 'in stock') return; // Prevent selection if products not in stock
    setOpenSelectProductComponents(true);
  };

  const sharedContentProps = {
    mode,
    activeMenuItem,
    setActiveMenuItem,
    lightThemeStyle,
    darkThemeStyle,
    showReceipt,
    setShowReceipt,
    MAX_ALLOWED_PENDING_ORDERS,
    loading,
    setLoading,
    selectedProduct,
    setSelectedProduct,
    quantity,
    setQuantity,
    error,
    setError,
    products,
    setProducts,
    filterRef,
    filterValue,
    setFilterValue,
    searchRef,
    searchTerm,
    setSearchTerm,
    scanMode,
    setScanMode,
    cart,
    setCart,
    setShowReceipt,
    pendingOrders,
    setPendingOrders,
    MAX_ALLOWED_PENDING_ORDERS,
    handleAddToCart,
    handleCheckout,
    workBranch,
    workBranchKey,
    // the Scheduled orders tabs show where the badge's orders are
    onlineDueCount: onlineDue.count,
    onlineAttention: onlineDue.attention,
  };

  // map active menu item to content component
  const CONTENT_COMPONENT_MAP = {
    'sales-items': SalesPointContent,
    cart: SalesPointContent,
    payment: SalesPointContent,
    'pending-orders': PendingOrder,
    'scheduled-orders-for-today': ScheduledOrdersForToday,
    waste: SalesPointWaste, // record stock lost (a manager approves it)
    'stock-count': SalesPointStockCount, // count stock during a stock take (a manager approves it)
    'unsynced-data': SalesPointUnsynced, // managers: this till's offline sales and product list
    cash: SalesPointCash, // cash handed over to a manager, the drawer count (both sign)
  };

  // Determine which content component to render based on the active menu item. If the active menu item doesn't have a specific component, default to SalesPointContent.
  const ActiveContentComponent =
    CONTENT_COMPONENT_MAP[activeMenuItem] || SalesPointContent;

  return (
    <div
      onClick={() => setUserMenuDropdown(false)}
      className="h-screen overflow-y-auto no-scrollbar flex flex-col items-center relative"
    >
      {/* HeadBar with props for mode, menu items, cart, and active menu item */}
      <HeadBar
        mode={mode}
        lightThemeStyle={lightThemeStyle}
        darkThemeStyle={darkThemeStyle}
        menuItems={menuItems}
        cart={cart}
        setCart={setCart}
        pendingOrders={pendingOrders}
        setPendingOrders={setPendingOrders}
        userMenuDropdown={userMenuDropdown}
        setUserMenuDropdown={setUserMenuDropdown}
        activeMenuItem={activeMenuItem}
        setActiveMenuItem={setActiveMenuItem}
        style={mode === 'light' ? lightThemeStyle : darkThemeStyle}
        workBranch={workBranch}
      />

      {/* Top search and filter bar */}
      <SubHeadbar
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        setScanMode={setScanMode}
        searchRef={searchRef}
        filterValue={filterValue}
        setFilterValue={setFilterValue}
        filterRef={filterRef}
        mode={mode}
        lightThemeStyle={lightThemeStyle}
        darkThemeStyle={darkThemeStyle}
        pendingOrders={pendingOrders}
        activeMenuItem={activeMenuItem}
        setActiveMenuItem={setActiveMenuItem}
        workBranch={workBranch}
        onlineDueCount={onlineDue.count}
        onlineAttention={onlineDue.attention}
      />

      {/* online orders due soon pop up (who sees them: OnlineOrderAlerts) */}
      <OnlineOrderAlerts
        workBranch={workBranch}
        setActiveMenuItem={setActiveMenuItem}
        onDue={onOnlineDue}
      />

      {/* Content area with dynamic component based on active menu item */}
      <div className="h-[calc(100vh-120px)] overflow-y-auto no-scrollbar w-full flex items-center justify-center relative">
        <ActiveContentComponent {...sharedContentProps} />
      </div>

      {/* Footer */}
      <Footer
        mode={mode}
        setMode={setMode}
        style={mode === 'light' ? lightThemeStyle : darkThemeStyle}
      />

      {/* Global Notification for Sales Point */}
      {notification && (
        <SalesPointNotification
          type={notification.type}
          title={notification.title}
          message={notification.message}
          autoCloseDuration={notification.autoCloseDuration || 3000}
          onClose={hideNotification}
          position="top-right"
        />
      )}

      {/* Overlay for selected product, onclick outside, close it */}
      {selectedProduct && (
        <div
          className={`absolute top-0 left-0 w-full h-full bg-black bg-opacity-50 flex items-center justify-center z-50`}
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '', y: '50%' }}
            animate={{ x: 0, y: 0 }}
            transition={{ duration: 0.3 }}
            className={`w-[640px] h-[70vh] flex justify-center items-center opacity-95 rounded-xl p-5 relative ${mode === 'light' ? lightThemeStyle : darkThemeStyle}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* close product modal */}
            {
              <button
                className={`absolute top-3 right-3 text-text-white transition-colors duration-200 bg-opacity-30 bg-error rounded-full p-1 hover:bg-opacity-50`}
                onClick={onClose}
              >
                <FaTimes className={`text-lg hover:text-error-hover`} />
              </button>
            }
            <SelectedProductCard
              product={selectedProduct}
              quantity={quantity}
              setQuantity={setQuantity}
              selectedChoices={selectedChoices}
              setSelectedChoices={setSelectedChoices}
              mode={mode}
              lightThemeStyle={lightThemeStyle}
              darkThemeStyle={darkThemeStyle}
              onClose={onClose}
              handleAddToCart={handleAddToCart}
              handleSelectComponents={handleSelectComponents}
              openSelectProductComponents={openSelectProductComponents}
              setOpenSelectProductComponents={setOpenSelectProductComponents}
            />
          </motion.div>
        </div>
      )}

      {/* Show successful payment card if payment was successful and there is a last paid order to display details for */}
      {showReceipt.success &&
        showReceipt?.order?.payment?.paymentStatus?.value === 'success' &&
        showReceipt?.order !== null && (
          <div
            className={`absolute top-0 left-0 w-full h-full bg-black bg-opacity-70 flex items-center justify-center z-10`}
          >
            <SuccessfullPaymentCard
              paidOrderDetails={showReceipt?.order}
              paymentData={showReceipt?.order?.payment}
              mode={mode}
              workBranch={workBranch}
              lightThemeStyle={lightThemeStyle}
              darkThemeStyle={darkThemeStyle}
              showReceipt={showReceipt}
              setShowReceipt={setShowReceipt}
            />
          </div>
        )}
    </div>
  );
};

export default SalesPoint;
