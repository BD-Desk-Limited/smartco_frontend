import React, { useState, useRef, useEffect } from 'react';
import CustomerLookUp from './CustomerLookUp';
import CartProductList from './CartProductList';
import CustomerLinkForm from './CustomerLinkForm';
import LinkedCustomer from './LinkedCustomer';
import BillAndSummary from '../payment/BillAndSummary';
import { getCustomerByCustomerNumberEmailOrPhoneService } from '@/services/customerServices';
import { FaCheckDouble, FaRegClock, FaTrashAlt } from 'react-icons/fa';
import { useNotification } from '@/contexts/notificationContext';
import { useConfirm } from '@/components/account/common/ConfirmModal';
import { logTillEvent } from '@/utilities/tillEventLog';

const Cart = ({
  products,
  cart,
  setCart,
  setActiveMenuItem,
  handleScan,
  handlePendOrder,
  handleCheckout,
  scannedId,
  setScannedId,
  scanMode,
  setScanMode,
  searchRef,
  filterRef,
  searchCustomerRef,
  workBranch,
  mode,
  lightThemeStyle,
  darkThemeStyle,
}) => {
  const inputRef = useRef(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const [customerSearchTerm, setCustomerSearchTerm] = useState('');
  const [customerData, setCustomerData] = useState({});
  const [linkedCustomerData, setLinkedCustomerData] = useState({});
  const [isOpenCustomerOverlay, setIsOpenCustomerOverlay] = useState(false);
  const [loading, setLoading] = useState(false);
  const [customerFetchError, setCustomerFetchError] = useState('');
  const [awaitingScanForCustomer, setAwaitingScanForCustomer] = useState(false);
  const [appliedOffers, setAppliedOffers] = useState([]);
  const [total, setTotal] = useState(0);
  const { showNotification } = useNotification();
  const [confirm, confirmModal] = useConfirm();

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  const workBranchVATRate =
    workBranch && workBranch.taxBand?.rates[0]?.rate
      ? workBranch.taxBand.rates[0].rate
      : 0;

  // always focus scanMode
  useEffect(() => {
    if (!scanMode || !workBranch) return;

    const focusScannerInput = () => {
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    };

    const timeoutId = window.setTimeout(focusScannerInput, 0);
    window.addEventListener('focus', focusScannerInput);

    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('focus', focusScannerInput);
    };
  }, [scanMode, workBranch, cart?.items]);

  // cleanup function to reset scan mode when component unmounts
  useEffect(() => {
    return () => {
      setScanMode(true);
    };
  }, [setScanMode]);

  // if cart is empty, switch to sales items tab
  useEffect(() => {
    if (cart?.items?.length === 0 || cart?.items === undefined) {
      setActiveMenuItem('sales-items');
    }
  }, [cart?.items, setActiveMenuItem]);

  const handleCustomerSearch = async (e) => {
    e.preventDefault();
    if (customerSearchTerm.trim() === '' || loading) return;

    try {
      setLoading(true);

      //fetch customer data, using searchterm
      setIsOpenCustomerOverlay(true);
      setLoading(true);
      setCustomerFetchError('');

      //if offline, show error message saying customer data cannot be fetched while offline
      if (!navigator.onLine) {
        setCustomerFetchError(
          'Sorry, cannot fetch customer data while offline.'
        );
      }
      //validate search term to allow only text, numbers, ., - and + for phone numbers, and @ for emails
      const validSearchTerm = /^[a-zA-Z0-9@.,+\-]+$/.test(customerSearchTerm);
      if (!validSearchTerm) {
        setCustomerFetchError('Invalid search term. Please try again.');
        return;
      }

      const response = await getCustomerByCustomerNumberEmailOrPhoneService(
        workBranch?._id,
        customerSearchTerm
      );

      if (response && response.data) {
        setCustomerData(response.data);
        setCustomerFetchError('');
        setCustomerSearchTerm('');
      }
      if (response && response.error) {
        setCustomerData({});
        setCustomerFetchError(response.error);
      }
    } catch (err) {
      console.error('Error fetching customer data:', err);
      setCustomerFetchError(
        'Failed to fetch customer data. Please try again later.'
      );
    } finally {
      setLoading(false);
      setCustomerSearchTerm('');
      setAwaitingScanForCustomer(false);
    }
  };

  const handleOpenOverlayForScanning = () => {
    searchCustomerRef.current?.focus();
    setCustomerSearchTerm('');
    setCustomerData({});
    setCustomerFetchError('');
    setIsOpenCustomerOverlay(true);
    setAwaitingScanForCustomer(true);
  };

  const handleClose = () => {
    setAwaitingScanForCustomer(false);
    setIsOpenCustomerOverlay(false);
    setCustomerFetchError('');
    setCustomerSearchTerm('');
    setScanMode(true);
  };

  //update linked customer state whenever cart's linkedCustomer changes
  useEffect(() => {
    setLinkedCustomerData(cart.linkedCustomer || {});
  }, [cart.linkedCustomer]);

  const handleUnlinkCustomer = () => {
    setCustomerData({});
    setCart((prevCart) => ({ ...prevCart, linkedCustomer: null }));
    setCustomerFetchError('');
    setAppliedOffers([]);
  };

  // empty the cart in one go (logged for the Voids report). A scheduled order brought here is
  // only put back: it stays scheduled and can be brought back again.
  const handleClearCart = async () => {
    if (
      cart?.payment?.paymentStatus?.amountPaid > 0 ||
      cart?.payment?.paymentStatus?.value === 'success'
    ) {
      showNotification(
        'warning',
        'Cannot clear the cart',
        'This order has been paid for.',
        3000
      );
      return;
    }
    const scheduled = Boolean(cart?.restoredFromScheduledOrder);
    const lines = cart?.items?.length || 0;
    const yes = await confirm(
      cart?.kioskOrder
        ? {
            title: 'Put this kiosk order back?',
            message: `It comes off the cart and waits under Scheduled orders › Online › At the counter, until it is paid or its time runs out.`,
            confirmText: 'Put it back',
          }
        : scheduled
          ? {
              title: 'Put this order back?',
              message:
                'It comes off the cart and stays a scheduled order. You can bring it back from Scheduled orders.',
              confirmText: 'Put it back',
            }
          : {
              title: 'Clear the cart?',
              message: `All ${lines} product line(s) will be taken off this order.`,
              confirmText: 'Clear cart',
              danger: true,
            }
    );
    if (!yes) return;
    logTillEvent(scheduled ? 'scheduledPutBack' : 'cartCleared', { cart });
    setCustomerData({});
    setCustomerFetchError('');
    setAppliedOffers([]);
    setCart({ items: [], linkedCustomer: null, payment: null });
  };

  const handleOptionAdditionalCost = (item) => {
    const optionAdditionalCost = item?.choices?.reduce((acc, obj) => {
      const additionalCost = obj.choice?.additionalPrice || 0;
      return acc + additionalCost;
    }, 0);
    return optionAdditionalCost;
  };

  const itemUnitCost = (item) => {
    const basePrice = item?.product?.price || 0;
    const itemTotalPrice = basePrice + handleOptionAdditionalCost(item);
    return itemTotalPrice;
  };

  const itemTotalCost = (item) => {
    const unitCost = itemUnitCost(item);
    const totalCost = unitCost * item?.quantity;
    return totalCost;
  };

  const productItemTax = (item) => {
    const taxableTaxRate = item?.product?.productTax?.baseTax || 0;
    const additionalTaxAmount =
      item?.product?.productTax?.additionalTaxAmount || 0;
    const unitCost = itemUnitCost(item);
    const taxAmount = (unitCost * taxableTaxRate) / 100;
    return taxAmount + additionalTaxAmount;
  };

  const productsTax = (cartItems) =>
    cartItems?.reduce((acc, item) => {
      return acc + productItemTax(item) * item.quantity;
    }, 0);

  const subtotal = (cartItems) =>
    cartItems?.reduce((acc, item) => {
      return acc + itemTotalCost(item);
    }, 0);

  const taxfreeProduct = (item) => {
    return item?.product?.productTax?.isTaxExcluded || false;
  };

  if (!isHydrated) {
    return null;
  }

  return (
    <div className="h-full rounded-lg">
      {/*Hidden Scanner input */}
      <input
        type="text"
        value={scannedId}
        onChange={(e) => setScannedId(e.target.value)}
        onKeyDown={handleScan}
        ref={inputRef}
        onBlur={(e) => {
          if (
            scanMode &&
            e.relatedTarget !== searchRef.current &&
            e.relatedTarget !== filterRef.current &&
            e.relatedTarget !== searchCustomerRef.current
          ) {
            setTimeout(() => inputRef.current?.focus(), 0);
          }
        }}
        style={{ position: 'absolute', left: '-9999px' }}
      />

      <div
        className={`h-full w-full rounded-lg ${mode === 'light' ? lightThemeStyle : darkThemeStyle}`}
      >
        {cart?.items?.length === 0 ? (
          <div
            className={`w-full h-full flex flex-col items-center justify-center ${mode === 'light' ? lightThemeStyle : darkThemeStyle}`}
          >
            <p className="text-lg font-semibold">Your cart is empty</p>
          </div>
        ) : (
          <div className="w-full h-full flex flex-row items-center justify-center">
            <div className="w-4/5 h-full rounded-lg mx-3 flex flex-col relative">
              {cart?.kioskOrder && (
                <p className="mt-2 rounded-md border border-sky-300 bg-sky-50 text-sky-900 px-2 py-1 text-sm">
                  Kiosk order <b>{cart.kioskOrderNumber}</b>
                  {cart.kioskName ? ` for ${cart.kioskName}` : ''}. Take the
                  payment as usual; it goes to the kitchen once paid.
                  {cart.kioskTotal != null &&
                    ` The kiosk showed ${cart.kioskTotal}.`}
                </p>
              )}
              <div className="w-full justify-between flex flex-row items-center gap-2">
                {/* Customer look-up/linking section */}
                {linkedCustomerData &&
                Object.keys(linkedCustomerData).length > 0 &&
                linkedCustomerData._id ? (
                  <LinkedCustomer
                    cart={cart}
                    handleUnlinkCustomer={handleUnlinkCustomer}
                    linkedCustomerData={linkedCustomerData}
                    setIsOpenCustomerOverlay={setIsOpenCustomerOverlay}
                    mode={mode}
                    lightThemeStyle={lightThemeStyle}
                    darkThemeStyle={darkThemeStyle}
                  />
                ) : (
                  <CustomerLinkForm
                    handleCustomerSearch={handleCustomerSearch}
                    customerSearchTerm={customerSearchTerm}
                    setCustomerSearchTerm={setCustomerSearchTerm}
                    setScanMode={setScanMode}
                    searchCustomerRef={searchCustomerRef}
                    mode={mode}
                    lightThemeStyle={lightThemeStyle}
                    darkThemeStyle={darkThemeStyle}
                    handleOpenOverlayForScanning={handleOpenOverlayForScanning}
                  />
                )}

                <div className="w-fit justify-end flex flex-col gap-2 text-sm">
                  <button
                    type="button"
                    className="px-1 py-2 border border-red-500 text-red-600 hover:bg-red-50 rounded-md flex items-center gap-1 h-fit"
                    onClick={handleClearCart}
                  >
                    <FaTrashAlt className="inline-block mr-1" />
                    {cart?.restoredFromScheduledOrder || cart?.kioskOrder
                      ? 'Put back'
                      : 'Clear cart'}
                  </button>
                  <button
                    className="px-1 py-2 bg-amber-500 hover:bg-amber-600 rounded-md text-white flex items-center gap-1 h-fit"
                    onClick={handlePendOrder}
                  >
                    <FaRegClock className="inline-block mr-1" />
                    Pend Order
                  </button>

                  <button
                    className="p-4 bg-brand-green rounded-md hover:bg-green-shadow1 text-white flex items-center gap-1 text-base font-semibold"
                    onClick={handleCheckout}
                  >
                    <FaCheckDouble className="inline-block mr-1" />
                    Checkout
                  </button>
                </div>
              </div>

              {/* Cart items list */}
              <CartProductList
                cart={cart}
                setCart={setCart}
                mode={mode}
                lightThemeStyle={lightThemeStyle}
                darkThemeStyle={darkThemeStyle}
                itemTotalCost={itemTotalCost}
                taxfreeProduct={taxfreeProduct}
                workBranchVATRate={workBranchVATRate}
              />
            </div>
          </div>
        )}
      </div>

      {isOpenCustomerOverlay && (
        <div
          className={`absolute top-0 left-0 w-full h-full bg-black bg-opacity-50 flex items-center justify-center z-50 `}
          onClick={handleClose}
        >
          <CustomerLookUp
            products={products}
            cart={cart}
            setCart={setCart}
            mode={mode}
            lightThemeStyle={lightThemeStyle}
            darkThemeStyle={darkThemeStyle}
            setIsOpenCustomerOverlay={setIsOpenCustomerOverlay}
            handleClose={handleClose}
            loading={loading}
            appliedOffers={appliedOffers}
            setAppliedOffers={setAppliedOffers}
            customerData={customerData}
            linkedCustomerData={linkedCustomerData}
            customerFetchError={customerFetchError}
            setCustomerData={setCustomerData}
            setCustomerFetchError={setCustomerFetchError}
            awaitingScanForCustomer={awaitingScanForCustomer}
            setAwaitingScanForCustomer={setAwaitingScanForCustomer}
          />
        </div>
      )}
      {confirmModal}
    </div>
  );
};

export default Cart;
