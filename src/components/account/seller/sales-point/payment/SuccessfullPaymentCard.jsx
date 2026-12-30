import React from 'react';
import { useRouter } from 'next/navigation';
import {
  discountBase,
  getTotalCashOfferDiscount,
  promisedCashDiscount,
  getVATAmount,
  itemGrossCost,
  itemTotalCost,
  optionGrossPrice,
  productsTax,
  subtotal,
} from '../cart/CartBillCalculationFunctions';
import SuccessfulPaymentDisplay from './SuccessfulPaymentDisplay';
import { useAuth } from '@/contexts/authContext';
import { useNotification } from '@/contexts/notificationContext';
import printReceipt from '../receipt-management/PrintReceipt';
import { tillIdentityOf } from '@/utilities/receiptNotes';
import SendReceipt from '../receipt-management/SendReceipt';
import { sendReceiptService } from '@/services/transactionServices';
import { useNewCustomerRegistration } from '@/contexts/newCustomerRegistrationContect';
import { commaNumberFormat } from '@/utilities/numbersUtils';
import { flattenProductOffers, getCashOfferLines } from '../cart/offerHelpers';
import { receiptNote } from './PaymentProgress';

const SuccessfullPaymentCard = ({
  paymentData,
  paidOrderDetails,
  mode,
  workBranch,
  lightThemeStyle,
  darkThemeStyle,
  showReceipt,
  setShowReceipt,
}) => {
  const router = useRouter();
  const { user } = useAuth();
  const { showNotification } = useNotification();
  const { setRegistrationData } = useNewCustomerRegistration();
  const [openSendReceipt, setOpenSendReceipt] = React.useState(false);
  const [isSending, setIsSending] = React.useState(false);

  const handleOpenNewCustomerRegistration = () => {
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

    if (!isOnline) {
      showNotification(
        'error',
        'Offline',
        'You are currently offline. Sorry, you cannot register a new customer while offline.',
        4000
      );
      return;
    }

    setRegistrationData({
      token: showReceipt?.customerRegToken || null,
      orderId: showReceipt?.order?.orderId || null,
      branch: workBranch,
    });

    handlePrintReceipt();
    router.push('/pages/account/sales-point/new-customer-registration');
  };

  const workBranchVATRate =
    workBranch && workBranch.taxBand?.rates[0]?.rate
      ? workBranch.taxBand.rates[0].rate
      : 0;

  const orderDateString = (dateTimeString) =>
    new Date(dateTimeString).toLocaleDateString();
  // Format the time to 12-hour format with AM/PM
  const orderTime = (dateTimeString) =>
    new Date(dateTimeString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      formatMatcher: 'basic',
    });

  // paymentStatus.amountPaid: paid in total so far; amountPaidNow: at this checkout; paidBefore: earlier
  const unpaidBalance =
    paymentData?.total - paymentData?.paymentStatus?.amountPaid;
  const paidBefore = paymentData?.paymentStatus?.paidBefore || 0;
  const amountPaidNow = paymentData?.paymentStatus?.amountPaidNow || 0;

  const isScheduled =
    paymentData?.selectedFulfillmentTime === 'Now' ? false : true;

  const cashOffers = () =>
    paidOrderDetails?.linkedCustomer?.appliedOffers?.filter(
      (offer) => offer.type === 'cash'
    ) || [];

  // the cash discount before tax (what the bill took off), and as promised to the customer (on
  // prices with tax when prices include it; the same otherwise)
  const cashDiscounts = () =>
    getTotalCashOfferDiscount(
      cashOffers(),
      paidOrderDetails?.items,
      workBranchVATRate
    ) || 0;
  const promisedDiscounts = () =>
    promisedCashDiscount(
      cashOffers(),
      paidOrderDetails?.items,
      workBranchVATRate
    ) || 0;

  // VAT on the subtotal after cash discounts, the same way the cart and the saved sale work it out
  const vatAmount = () =>
    getVATAmount(paidOrderDetails?.items, cashOffers(), workBranchVATRate) || 0;

  // every free product handed over, one entry per product (rewards can hold several picks)
  const productOffers = () =>
    flattenProductOffers(paidOrderDetails?.linkedCustomer?.appliedOffers || []);

  // one line per applied cash offer: its amount as promised, and its share of the discount before tax
  const cashOfferLines = () => {
    const promised = promisedDiscounts();
    const ratio = promised > 0 ? cashDiscounts() / promised : 1;
    return getCashOfferLines(
      paidOrderDetails?.linkedCustomer?.appliedOffers || [],
      discountBase(paidOrderDetails?.items, workBranchVATRate) || 0
    ).map((line) => ({ ...line, beforeTax: line.amount * ratio }));
  };
  // the discount before tax differs from the one promised (prices include tax)
  const showBeforeTax = () =>
    Math.abs(promisedDiscounts() - cashDiscounts()) >= 0.005;

  // the company's currency symbol (the server sends it with every product), on every receipt amount
  // (an order of free reward items only: from its offers)
  const currency =
    paidOrderDetails?.items?.find((i) => i?.product?.currency)?.product
      ?.currency ||
    (paidOrderDetails?.linkedCustomer?.appliedOffers || []).find(
      (o) => o?.currency
    )?.currency ||
    '';
  const money = (value) =>
    `${currency}${commaNumberFormat(value, 2) || '0.00'}`;

  const freeItemsForReceipt = () =>
    productOffers().map((offer) => ({
      name: offer?.product?.name || 'Free item',
      quantity: offer?.quantity || 1,
      price: 'FREE',
      isFree: true,
      promo: offer?.description || '',
      options: (offer?.selectedChoices || []).map((choice) => ({
        additionalPrice: 0, // choices on a reward item are free too
        name: choice?.material?.name || 'Option',
      })),
    }));

  const discountsForReceipt = () =>
    cashOfferLines().map((line) => ({
      description: line.description,
      label: line.label,
      amount: money(line.amount),
      beforeTax: money(line.beforeTax),
    }));

  const getReceiptData = () => ({
    transactionId: paidOrderDetails?.orderId,
    currency,
    // structured copies for receipt templates that want to lay these out themselves
    freeItems: freeItemsForReceipt(),
    discounts: discountsForReceipt(),
    metaData: {
      title: isScheduled
        ? `Advanced order note for - ${orderDateString(paymentData?.orderScheduledDateTime)}, ${orderTime(paymentData?.orderScheduledDateTime)}`
        : 'Sales Receipt',
      // the business, or the branch's brand (Company information), then the branch
      businessName: tillIdentityOf(user, workBranch?._id).name,
      businessLogo: tillIdentityOf(user, workBranch?._id).logo || '',
      // the server takes the name and logo for emailed receipts from this branch's records
      branchId: workBranch?._id || null,
      storeName: workBranch?.name || 'Store Name',
      address: workBranch?.address || 'Store Address',
      phone: workBranch?.phoneNumber || 'Store Phone',
      date: `${orderDateString(paymentData?.paymentStatus?.time)}, ${orderTime(paymentData?.paymentStatus?.time)}`,
      cashierName: user?.fullName || ' ',
    },
    // free items go in the item list too (price 'FREE') so every receipt channel shows them
    listOfItems: [
      ...(paidOrderDetails?.items?.map((item) => ({
        name: item?.product?.name || 'Item...',
        quantity: item?.quantity || 0,
        // with tax (what the customer pays for the line, before discounts), and net of tax
        price: money(itemGrossCost(item, workBranchVATRate)),
        netPrice: money(itemTotalCost(item)),
        options:
          item?.choices?.map((choiceObj) => ({
            // with tax, like the line (the till showed it so)
            additionalPrice: optionGrossPrice(
              choiceObj?.choice,
              item,
              workBranchVATRate
            ),
            name: choiceObj?.choice?.material?.name || 'Option',
          })) || [],
      })) || []),
      ...freeItemsForReceipt(),
    ],
    endNotes: [
      {
        // the lines' net prices (the lines show them with tax too)
        label: 'Subtotal (before tax):',
        value: money(subtotal(paidOrderDetails?.items)),
      },
      {
        label: `Tax (${commaNumberFormat(workBranchVATRate, 2)}%)`,
        value: money(vatAmount()),
      },
      productsTax(paidOrderDetails?.items) > 0
        ? {
            label: 'Products Tax:',
            value: money(productsTax(paidOrderDetails?.items)),
          }
        : false,
      // one line per cash offer, then the combined total when there is more than one
      ...discountsForReceipt().map((d) => ({
        label: `Discount - ${d.description}${d.label ? ` (${d.label})` : ''}:`,
        value: `- ${d.amount}${showBeforeTax() ? ` (${d.beforeTax} before tax)` : ''}`,
      })),
      cashOfferLines().length > 1
        ? {
            label: 'Total Discounts:',
            value: `- ${money(promisedDiscounts())}${showBeforeTax() ? ` (${money(cashDiscounts())} before tax)` : ''}`,
          }
        : false,
      {
        // a scheduled order's price is only fixed when it is collected
        label: isScheduled ? 'Estimated Total:' : 'Total Amount:',
        value: money(paymentData?.total),
      },
      // paid at earlier checkouts (a scheduled order's deposits), then at this one
      paidBefore > 0
        ? {
            label: 'Paid Earlier:',
            value: money(paidBefore),
          }
        : false,
      isScheduled || paidBefore > 0
        ? {
            label: 'Paid Now:',
            value: money(amountPaidNow),
          }
        : false,
      isScheduled
        ? unpaidBalance > 0 && {
            label: 'Unpaid Balance:',
            value: money(unpaidBalance),
          }
        : false,
      // made-to-order items sent to the kitchen screen: the number called out
      paidOrderDetails?.kitchenTicket?.number
        ? {
            label: 'Your order number:',
            value: paidOrderDetails.kitchenTicket.number,
          }
        : false,
      // a kiosk order paid here: its number and collection code (a second copy of the kiosk's)
      paidOrderDetails?.kioskOrderNumber
        ? { label: 'Kiosk order:', value: paidOrderDetails.kioskOrderNumber }
        : false,
      paidOrderDetails?.kioskCode
        ? {
            label: 'Collection code:',
            value: paidOrderDetails.kioskCode,
          }
        : false,
    ].filter(Boolean),
    footer: receiptNote(user, isScheduled),
  });

  const receiptText = (() => {
    const receiptData = getReceiptData();

    const itemsText = receiptData.listOfItems
      .map((item, index) => {
        const optionsText =
          item.options?.length > 0
            ? ` (${item.options.map((option) => option.name).join(', ')})`
            : '';
        if (item.isFree) {
          const promoText = item.promo ? ` [${item.promo}]` : '';
          return `${index + 1}. ${item.name}${optionsText} x${item.quantity} - FREE${promoText}`;
        }
        // prices are already formatted strings (e.g. "₦1,250.00")
        return `${index + 1}. ${item.name}${optionsText} x${item.quantity} - ${item.price}${item.netPrice ? ` (net ${item.netPrice})` : ''}`;
      })
      .join('\n');

    const totalsText = receiptData.endNotes
      ?.map((note) => `${note.label} ${note?.value}`)
      ?.join('\n');

    return [
      receiptData.metaData.title,
      ...(receiptData.metaData.businessName
        ? [receiptData.metaData.businessName]
        : []),
      receiptData.metaData.storeName,
      receiptData.metaData.address,
      receiptData.metaData.phone,
      `Date: ${receiptData.metaData.date}`,
      `Cashier: ${receiptData.metaData.cashierName}`,
      `Transaction ID: ${receiptData.transactionId}`,
      '',
      'Items:',
      itemsText,
      '',
      totalsText,
      '',
      receiptData.footer,
    ].join('\n');
  })();

  const handleSendReceipt = () => {
    setOpenSendReceipt(true);
  };

  const handleSendEmailReceipt = async () => {
    setIsSending(true);

    try {
      const receiptData = getReceiptData();
      const response = await sendReceiptService({
        transactionId: paidOrderDetails?.orderId,
        channel: 'email',
        recipient: {
          email: paidOrderDetails?.linkedCustomer?.email,
          customerId: paidOrderDetails?.linkedCustomer?._id,
          customerName: paidOrderDetails?.linkedCustomer?.name,
        },
        receiptData: receiptData,
      });

      if (response?.error) {
        showNotification('error', 'Email Send Failed', response.error, 4000);
        setIsSending(false);
        return;
      }

      showNotification(
        'success',
        'Receipt Sent',
        `Receipt sent to ${paidOrderDetails?.linkedCustomer?.email} successfully`,
        3000
      );
      setOpenSendReceipt(false);
      setShowReceipt({ success: false, order: null });
    } catch (error) {
      console.error(error || 'error sending receipt');
    } finally {
      setIsSending(false);
    }
  };

  //TODO: Implement WhatsApp receipt sending functionality in the service and handle response accordingly
  const handleSendWhatsappReceipt = async () => {
    setIsSending(true);
    try {
      showNotification(
        'Warning',
        'WhatsApp Service unavailable',
        'Whatsapp receipt method is currently unavailable...',
        3000
      );

      setOpenSendReceipt(false);
      setShowReceipt({ success: false, order: null });
    } catch (error) {
      console.error(error || 'error sending whatsapp receipt');
    } finally {
      setIsSending(false);
    }
  };

  const handlePrintReceipt = () => {
    setIsSending(true);
    try {
      const receiptData = getReceiptData();
      printReceipt(receiptData);
      setShowReceipt({ success: false, order: null });
    } catch (error) {
      console.error(error || 'error printing receipt');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <SuccessfulPaymentDisplay
        paymentData={paymentData}
        paidOrderDetails={paidOrderDetails}
        mode={mode}
        lightThemeStyle={lightThemeStyle}
        darkThemeStyle={darkThemeStyle}
        setShowReceipt={setShowReceipt}
        showReceipt={showReceipt}
        handlePrintReceipt={handlePrintReceipt}
        handleSendReceipt={handleSendReceipt}
        isScheduled={isScheduled}
        note={isScheduled ? user?.receiptNotes?.scheduled?.trim() : ''}
        unpaidBalance={unpaidBalance}
        orderDateString={orderDateString}
        orderTime={orderTime}
        cashDiscounts={cashDiscounts}
        promisedDiscounts={promisedDiscounts}
        showBeforeTax={showBeforeTax}
        cashOfferLines={cashOfferLines}
        vatAmount={vatAmount}
        currency={currency}
        productOffers={productOffers}
        workBranchVATRate={workBranchVATRate}
        handleOpenNewCustomerRegistration={handleOpenNewCustomerRegistration}
      />

      {openSendReceipt && (
        <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black bg-opacity-70 p-3 h-full">
          <SendReceipt
            linkedCustomer={paidOrderDetails?.linkedCustomer}
            receiptText={receiptText}
            isScheduled={isScheduled}
            onClose={() => setOpenSendReceipt(false)}
            onSendEmail={handleSendEmailReceipt}
            onSendWhatsapp={handleSendWhatsappReceipt}
            isSending={isSending}
          />
        </div>
      )}
    </>
  );
};

export default SuccessfullPaymentCard;
