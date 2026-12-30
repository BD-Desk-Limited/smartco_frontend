import { motion } from 'framer-motion';
import Image from 'next/image';
import React from 'react';
import {
  FaEnvelope,
  FaGift,
  FaPaperPlane,
  FaPrint,
  FaShoppingBag,
  FaUserAlt,
  FaWhatsapp,
} from 'react-icons/fa';
import {
  getVATAmount,
  itemGrossCost,
  itemTotalCost,
  productsTax,
  subtotal,
} from '../cart/CartBillCalculationFunctions';
import { commaNumberFormat } from '@/utilities/numbersUtils';
import { methodLabel } from '@/utilities/paymentMethods';

const SuccessfulPaymentDisplay = ({
  paymentData,
  paidOrderDetails,
  setShowReceipt,
  mode,
  lightThemeStyle,
  darkThemeStyle,
  showReceipt,
  handlePrintReceipt,
  handleSendReceipt,
  isScheduled,
  note = '', // the company's advance order note, shown under the estimated total
  unpaidBalance,
  orderDateString,
  orderTime,
  cashDiscounts,
  promisedDiscounts,
  showBeforeTax,
  cashOfferLines,
  vatAmount,
  currency,
  productOffers,
  workBranchVATRate,
  handleOpenNewCustomerRegistration,
}) => {
  const paidBefore = paymentData?.paymentStatus?.paidBefore || 0; // at earlier checkouts
  const amountPaidNow = paymentData?.paymentStatus?.amountPaidNow || 0; // at this checkout
  return (
    <div
      className={`flex flex-row justify-center items-center gap-1 w-[640px] h-[90vh] p-3 rounded-lg ${mode === 'light' ? lightThemeStyle : darkThemeStyle} p-5 rounded-lg`}
    >
      {/* Payment confirmation and details section */}
      <div
        className={`flex flex-col justify-between items-start gap-0 w-2/3 h-full`}
      >
        <h2 className="text-xl font-thin">
          {isScheduled ? 'Order Schedule Details' : 'Payment Details'}
        </h2>

        <div className="flex items-center justify-center gap-1 flex-col w-full my-5">
          <motion.h1
            className="text-5xl font-bold flex items-center justify-center w-full animate-pulse"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1 }}
          >
            <Image
              src={'/assets/verified.png'}
              alt=""
              width={100}
              height={100}
            />
          </motion.h1>
          <div className="text-center text-sm text-success font-semibold ">
            {paymentData?.paymentStatus?.label || 'Payment confirmed!!!'}
          </div>
          {/* made-to-order items sent to the kitchen screen: the number to call out */}
          {paidOrderDetails?.kitchenTicket?.number && (
            <div className="mt-3 w-full rounded-lg border-2 border-amber-400 bg-amber-50 px-4 py-2 text-center text-amber-900">
              <div className="text-sm">
                Sent to the kitchen. Give the customer number
              </div>
              <div className="text-3xl font-black tracking-tight">
                {paidOrderDetails.kitchenTicket.number}
              </div>
              <div className="text-xs">
                It shows on the waiting screen when it’s ready.
              </div>
            </div>
          )}
        </div>

        <div className="font-mono">
          <p className="flex flex-col">
            {isScheduled && (
              <span>
                <strong>Payment: </strong>
                {paymentData?.selectedPaymentPlan?.label}
              </span>
            )}
            {/* the method only when money was taken at this checkout */}
            {paymentData?.paymentType && (
              <span>
                <strong>Payment Method: </strong>
                {methodLabel(paymentData.paymentType)}
              </span>
            )}
            {paidBefore > 0 && (
              <span>
                <strong>Paid earlier: </strong>
                {commaNumberFormat(paidBefore, 2)}
              </span>
            )}
            {(isScheduled || paidBefore > 0) && (
              <span>
                <strong>Paid now: </strong>
                {commaNumberFormat(amountPaidNow, 2)}
              </span>
            )}
            {isScheduled && unpaidBalance > 0 && (
              <span className="">
                <strong>Unpaid Balance: </strong>
                {commaNumberFormat(unpaidBalance, 2)}
              </span>
            )}
            {isScheduled && (
              <span className="font-semibold">
                Scheduled for:{' '}
                {orderDateString(paymentData?.orderScheduledDateTime)} at{' '}
                {orderTime(paymentData?.orderScheduledDateTime)}
              </span>
            )}
          </p>
          <p>
            <strong>
              {isScheduled ? 'Estimated Total: ' : 'Total Amount: '}
            </strong>
            {commaNumberFormat(paymentData?.total, 2)}
          </p>
          {isScheduled && note && (
            <p className="text-xs text-text-gray mt-1 whitespace-pre-line">
              {note}
            </p>
          )}
        </div>

        {/*Action buttons*/}
        <div className="flex flex-col items-center justify-center gap-2 w-full my-5">
          <button
            className={`px-2 py-2 rounded-md border-2 transition-colors w-full hover:border-green-600`}
            onClick={() => {
              handlePrintReceipt();
              setShowReceipt({ success: false, order: null });
            }}
          >
            <FaPrint className="inline-block mr-2" />
            {isScheduled ? 'Print Advance Order notice' : 'Print Receipt'}
          </button>
          {/* Send soft copy Receipt */}
          {showReceipt?.order?.linkedCustomer !== null ? (
            <button
              className={`px-2 py-2 rounded-md border-2 transition-colors w-full hover:border-green-600`}
              onClick={handleSendReceipt}
            >
              <FaPaperPlane className="inline-block mr-2" />
              {isScheduled ? 'Send Advance Order notice' : 'Send Receipt'}
              <FaWhatsapp className="inline-block ml-2 text-green-500" />
              <FaEnvelope className="inline-block ml-2 text-blue-500" />
            </button>
          ) : (
            <button
              className={`px-2 py-2 text-green-600 font-semibold rounded-md border-2 transition-colors w-full hover:border-green-600`}
              onClick={handleOpenNewCustomerRegistration}
            >
              <FaUserAlt className="inline-block mr-2 text-green-600" />
              Register Customer
            </button>
          )}
        </div>
      </div>

      {/* Order details section */}
      <div className="flex gap-1 flex-col justify-between p-1 w-full border rounded-lg h-full">
        {/* Order details header and product list */}
        <div className="flex flex-col gap-2 w-full h-auto max-h-[80%]">
          <div className="flex flex-col gap-1 w-full items-center">
            <h3 className=" font-semibold">
              Order Details (
              {(paidOrderDetails?.items?.length || 0) > 1
                ? `${paidOrderDetails?.items?.length} items`
                : `${paidOrderDetails?.items?.length} item`}
              )
            </h3>
            <span className="text-text-gray text-xs">{paymentData?.id}</span>

            <p className="text-text-gray text-sm w-full text-left">
              <span className="font-semibold">Date: </span>
              {orderDateString(paymentData?.paymentStatus?.time)}
              {', '}
              {orderTime(paymentData?.paymentStatus?.time)}
            </p>
          </div>

          {/* List of cart items */}
          <div className="flex flex-col gap-1 w-full overflow-y-auto scrollbar-thin ">
            {paidOrderDetails?.items?.map((item) => (
              <div
                key={item.cartItemId}
                className={`border-y rounded-sm flex items-center gap-1 px-1 ${mode === 'light' ? 'bg-gray-shadow10' : 'bg-gray-shadow1'}`}
              >
                <div className="flex items-center gap-4">
                  {item.product?.imageURL ? (
                    <Image
                      src={item.product?.imageURL}
                      alt={item.product?.name || 'item Image'}
                      width={30}
                      height={30}
                      className="w-9 h-9 object-cover rounded shadow-sm"
                    />
                  ) : (
                    <FaShoppingBag
                      className={`w-9 h-9 text-gray-500 ${mode === 'light' ? 'bg-gray-shadow7' : 'bg-gray-shadow8'} rounded`}
                    />
                  )}
                </div>

                <div className="flex-1 flex-col items-start gap-1">
                  <p className="text-base">{item.product?.name}</p>
                  {/* choices display until width is exhausted */}
                  <p className="text-sm font-thin text-text-gray truncate max-w-[250px]">
                    {(Array.isArray(item?.choices) ? item.choices : [])
                      .map((obj) => obj.choice?.material?.name)
                      .join(', ')
                      .slice(0, 40)}
                  </p>
                </div>

                {/* the line with tax (what the customer pays for it), then net of tax */}
                <div className="flex flex-col items-end gap-0.5">
                  <p className="font-bold text-sm">
                    {item?.product?.currency}
                    {commaNumberFormat(
                      itemGrossCost(item, workBranchVATRate),
                      2
                    )}
                  </p>
                  <p className="text-xs text-text-gray">
                    {item.quantity} x {item?.product?.currency}
                    {commaNumberFormat(
                      itemGrossCost(item, workBranchVATRate) /
                        (item.quantity || 1),
                      2
                    )}
                  </p>
                  <p className="text-xs text-text-gray">
                    net {item?.product?.currency}
                    {commaNumberFormat(itemTotalCost(item), 2)}
                  </p>
                </div>
              </div>
            ))}
            {/* Display applied product offers */}
            {productOffers()?.length > 0 ? (
              <div className="flex flex-col sticky bottom-0">
                {productOffers()?.map((offer, index) => (
                  <div
                    key={index}
                    className={`border-y rounded-sm flex items-center gap-1 px-1 ${mode === 'light' ? 'bg-gray-shadow10' : 'bg-gray-shadow1'}`}
                  >
                    <div className="flex items-center gap-4">
                      {offer?.product?.imageURL ? (
                        <Image
                          src={offer.product?.imageURL}
                          alt={offer.product?.name || 'item Image'}
                          width={30}
                          height={30}
                          className="w-9 h-9 object-cover rounded shadow-sm"
                        />
                      ) : (
                        <FaShoppingBag
                          className={`w-9 h-9 text-gray-500 ${mode === 'light' ? 'bg-gray-shadow7' : 'bg-gray-shadow8'} rounded`}
                        />
                      )}
                    </div>

                    <div className="flex-1 flex-col items-start gap-1 min-w-0">
                      <p className="text-base">{offer.product?.name}</p>
                      {offer?.description && (
                        <p className="text-xs text-green-600 truncate max-w-[250px]">
                          {offer.description}
                        </p>
                      )}
                      {/* choices display until width is exhausted */}
                      <p className="text-sm font-thin text-text-gray truncate max-w-[250px]">
                        {(Array.isArray(offer?.selectedChoices)
                          ? offer.selectedChoices
                          : []
                        )
                          .map((obj) => obj?.material?.name)
                          .filter(Boolean)
                          .join(', ')
                          .slice(0, 40)}
                      </p>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                      <p className="flex items-center gap-1 text-sm font-semibold text-green-500">
                        <FaGift /> Free
                      </p>
                      <p className="text-xs text-text-gray">
                        qty: {offer?.quantity || 1}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* Total amount paid and subtotal details */}
        <div className="flex flex-col gap-1 w-full p-2">
          <hr className="border-brand-gray border-1" />
          <p className="flex items-center justify-between w-full">
            <span className="text-sm">Sub Total (before tax)</span>
            <span className="text-sm text-text-gray ml-1 font-semibold">
              {commaNumberFormat(subtotal(paidOrderDetails?.items), 2)}
            </span>
          </p>
          <p className="flex items-center justify-between w-full">
            <span className="text-sm">
              Tax ({commaNumberFormat(workBranchVATRate, 2)}%)
            </span>
            <span className="text-sm text-text-gray ml-1 font-semibold">
              {commaNumberFormat(vatAmount(), 2)}
            </span>
          </p>
          {productsTax(paidOrderDetails?.items) &&
          productsTax(paidOrderDetails?.items) > 0 ? (
            <p className="flex items-center justify-between w-full">
              <span className="text-sm">Products Tax</span>{' '}
              <span className="text-sm text-text-gray ml-1 font-semibold">
                {commaNumberFormat(productsTax(paidOrderDetails?.items), 2)}
              </span>
            </p>
          ) : null}
          {/* one line per applied cash offer */}
          {cashOfferLines().map((line) => (
            <p
              key={line.offerId}
              className="text-sm flex flex-row justify-between gap-2"
            >
              <span className="truncate">
                Discount - {line.description}
                {line.label && (
                  <span className="text-xs text-text-gray">
                    {' '}
                    ({line.label})
                  </span>
                )}
              </span>
              {/* as promised; before tax too when prices include tax */}
              <span className="text-sm text-green-600 ml-1 font-semibold whitespace-nowrap text-right">
                -{currency}
                {commaNumberFormat(line.amount, 2)}
                {showBeforeTax() && (
                  <span className="block text-[11px] font-normal text-text-gray">
                    {currency}
                    {commaNumberFormat(line.beforeTax, 2)} before tax
                  </span>
                )}
              </span>
            </p>
          ))}
          {cashOfferLines().length > 1 ? (
            <p className="text-sm flex flex-row justify-between">
              <span>Total Discounts:</span>{' '}
              <span className="text-sm text-text-gray ml-1 font-semibold">
                {'-'}
                {currency}
                {commaNumberFormat(promisedDiscounts(), 2)}
                {showBeforeTax() && (
                  <span className="block text-[11px] font-normal">
                    {currency}
                    {commaNumberFormat(cashDiscounts(), 2)} before tax
                  </span>
                )}
              </span>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export default SuccessfulPaymentDisplay;
