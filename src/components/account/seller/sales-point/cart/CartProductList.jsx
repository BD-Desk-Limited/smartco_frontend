import Image from 'next/image';
import React from 'react';
import { useNotification } from '@/contexts/notificationContext';
import {
  FaMinus,
  FaMoneyCheckAlt,
  FaPlus,
  FaShoppingBag,
  FaTrashAlt,
} from 'react-icons/fa';
import { commaNumberFormat } from '@/utilities/numbersUtils';
import { itemGrossCost } from './CartBillCalculationFunctions';
import { logTillEvent } from '@/utilities/tillEventLog';

const CartProductList = ({
  cart,
  setCart,
  itemTotalCost,
  taxfreeProduct,
  workBranchVATRate,
  mode,
  lightThemeStyle,
  darkThemeStyle,
}) => {
  const { showNotification } = useNotification();

  const handleQuantityIncrease = (item) => {
    // a kiosk order: what the customer chose (the kitchen makes that); to change it, they order again
    if (cart?.kioskOrder) {
      showNotification(
        'warning',
        'Kiosk order in the cart',
        'A kiosk order can’t be changed here. Take the payment, or put it back and let the customer order again.',
        6000
      );
      return;
    }
    if (cart?.restoredFromScheduledOrder) {
      showNotification(
        'warning',
        'Order Modification Not Allowed',
        'Orders restored from a scheduled order cannot be modified.',
        6000
      );
      return;
    }

    setCart((prev) => ({
      ...prev,
      items: prev.items.map((cartItem) =>
        cartItem.cartItemId === item.cartItemId
          ? { ...cartItem, quantity: Number(cartItem.quantity) + 1 }
          : cartItem
      ),
    }));
  };

  const handleQuantityDecrease = (item) => {
    // a kiosk order: what the customer chose (the kitchen makes that); to change it, they order again
    if (cart?.kioskOrder) {
      showNotification(
        'warning',
        'Kiosk order in the cart',
        'A kiosk order can’t be changed here. Take the payment, or put it back and let the customer order again.',
        6000
      );
      return;
    }
    if (cart?.restoredFromScheduledOrder) {
      showNotification(
        'warning',
        'Order Modification Not Allowed',
        'Orders restored from a scheduled order cannot be modified.',
        6000
      );
      return;
    }
    if (item.quantity === 1) return; // prevent quantity from going below 1
    logTillEvent('quantityReduced', { cart, items: [item], quantity: 1 });
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((cartItem) =>
        cartItem.cartItemId === item.cartItemId
          ? { ...cartItem, quantity: Number(cartItem.quantity) - 1 }
          : cartItem
      ),
    }));
  };

  const handleRemoveFromCart = (item) => {
    // a kiosk order: what the customer chose (the kitchen makes that); to change it, they order again
    if (cart?.kioskOrder) {
      showNotification(
        'warning',
        'Kiosk order in the cart',
        'A kiosk order can’t be changed here. Take the payment, or put it back and let the customer order again.',
        6000
      );
      return;
    }
    // if item has been paid for, prevent removal and show alert
    if (cart?.restoredFromScheduledOrder) {
      showNotification(
        'warning',
        'Order Modification Not Allowed',
        'Orders restored from a scheduled order cannot be modified.',
        6000
      );
      return;
    }

    if (
      cart?.payment?.paymentStatus?.amountPaid > 0 ||
      cart?.payment?.paymentStatus?.value === 'success'
    ) {
      showNotification(
        'warning',
        'Item Removal',
        'This item has been paid for and cannot be removed.',
        3000
      );
      return;
    }

    logTillEvent('itemRemoved', { cart, items: [item] });

    // If it's the last item in the cart, clear the cart entirely
    if (cart?.items?.length === 1) {
      setCart({
        items: [],
      }); // Clear cart if it's the last item
      return;
    }
    // Remove the item from the cart if there are multiple items
    setCart((prev) => ({
      ...prev,
      items: prev.items.filter((cartItem) => cartItem !== item),
    }));
  };

  return (
    <div
      className={`p-1 ml-5 flex-1 overflow-y-auto max-h-[50vh] scrollbar-thin ${mode === 'light' ? lightThemeStyle : darkThemeStyle}`}
    >
      {/* List of cart items */}
      {cart?.items?.map((item, index) => (
        <div
          key={item.cartItemId}
          className={`mb-2 border-y rounded-sm p-1 flex items-center gap-2 ${mode === 'light' ? 'bg-gray-shadow10' : 'bg-gray-shadow1'}`}
        >
          <span className="text-sm pr-2">{index + 1}</span>
          <div className="flex items-center gap-4">
            {item.product?.imageURL ? (
              <Image
                src={item.product?.imageURL}
                alt={item.product?.name || 'product Image'}
                width={50}
                height={50}
                className="w-12 h-12 object-cover rounded shadow-sm"
              />
            ) : (
              <FaShoppingBag
                className={`w-12 h-12 text-gray-500 ${mode === 'light' ? 'bg-gray-shadow7' : 'bg-gray-shadow8'} rounded`}
              />
            )}
          </div>

          <div className="flex-1 flex-col items-start gap-1">
            <p className="font-semibold text-base">{item.product?.name}</p>
            {/* made to order: the customer waits for it (utilities/prepTime.js on the server) */}
            {item.product?.prepMinutes > 0 && (
              <p className="text-xs text-amber-700">
                Made to order · ready in about {item.product.prepMinutes} min
              </p>
            )}
            {/* choices display until width is exhausted */}
            <p className="text-sm">
              {item.choices
                ?.map((obj, idx) => obj.choice?.material?.name)
                .join(', ')
                .slice(0, 50)}
            </p>

            {/* Quantity controls */}
            <div className={`flex flex-row items-center gap-4 my-1`}>
              <span className="text-sm font-semibold">Quantity</span>
              <button
                className="hover:bg-green-shadow1 transition-colors duration-200 bg-brand-green rounded-md px-1 py-1"
                onClick={() =>
                  commaNumberFormat(handleQuantityDecrease(item), 0)
                }
              >
                <FaMinus className={`text-sm text-white`} />
              </button>
              <span className="font-semibold text-brand-green">
                {item.quantity}
              </span>
              <button
                className="hover:bg-green-shadow1 transition-colors duration-200 bg-brand-green rounded-md px-1 py-1"
                onClick={() =>
                  commaNumberFormat(handleQuantityIncrease(item), 0)
                }
              >
                <FaPlus className={`text-sm text-white`} />
              </button>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1">
            {/* the line with tax (what the customer pays for it: the shelf price when prices
                include tax), then net of tax, as on the receipt */}
            <p className="font-bold">
              {item?.product?.currency}
              {commaNumberFormat(itemGrossCost(item, workBranchVATRate), 2)}
            </p>
            <p className="text-sm">
              {item.quantity} x {item?.product?.currency}
              {commaNumberFormat(
                itemGrossCost(item, workBranchVATRate) / (item.quantity || 1),
                2
              )}
            </p>
            <p className="text-xs text-text-gray">
              net {item?.product?.currency}
              {commaNumberFormat(itemTotalCost(item), 2)}
            </p>

            {taxfreeProduct(item) && (
              <p className="text-sm text-brand-green font-semibold flex items-center gap-1">
                <FaMoneyCheckAlt className="text-brand-green" /> Tax Free
              </p>
            )}

            {/* Delete button */}
            <button className="hover:animate-pulse cursor-pointer p-1 hover:bg-gray-shadow7 rounded transition-colors duration-200">
              <FaTrashAlt
                title="remove from cart"
                className={` text-error transition-transform duration-100`}
                onClick={() => handleRemoveFromCart(item)}
              />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default CartProductList;
