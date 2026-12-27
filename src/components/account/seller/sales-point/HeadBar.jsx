import Image from 'next/image';
import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/authContext';
import { firstName, initials } from '@/utilities/stringUtils';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import {
  FaChevronCircleDown,
  FaChevronCircleLeft,
  FaDoorOpen,
} from 'react-icons/fa';
import { consoleHome } from './consoleHome';
import { useSalesPoint } from '@/contexts/salesPointContext';
import { flushTillEvents, logTillEvent } from '@/utilities/tillEventLog';
import LogoutOrdersModal from './pending-order/LogoutOrdersModal';
import { tillIdentityOf } from '@/utilities/receiptNotes';

const HeadBar = ({
  style,
  lightThemeStyle,
  darkThemeStyle,
  menuItems,
  userMenuDropdown,
  setUserMenuDropdown,
  activeMenuItem,
  setActiveMenuItem,
  cart,
  setCart,
  pendingOrders,
  setPendingOrders,
  mode,
  workBranch,
}) => {
  const { user, logOutSalesPoint } = useAuth();
  const { handleUpdateSalesPointState } = useSalesPoint();
  const [askLogout, setAskLogout] = useState(false);
  // the business's logo (Company information); the till's own icon when there is none, or it
  // can't load (offline)
  const [logoFailed, setLogoFailed] = useState(null);
  // the branch's brand, or the business (tillIdentityOf)
  const identity = tillIdentityOf(user, workBranch?._id);
  const logo =
    identity.logo && logoFailed !== identity.logo ? identity.logo : null;
  const [loggingOut, setLoggingOut] = useState(false);

  // send the till's log before the token goes (at most a few seconds), then log out
  const finishLogout = async () => {
    setLoggingOut(true);
    await Promise.race([
      flushTillEvents(),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
    logOutSalesPoint();
  };

  // orders in hand: the cashier decides what happens to each first
  const handleLogout = () => {
    if (cart?.items?.length > 0 || pendingOrders?.length > 0) {
      setAskLogout(true);
      return;
    }
    finishLogout();
  };

  const handleLogoutChoices = ({ cart: cartChoice, parked }) => {
    const sellerId = user?._id || user?.id;
    if (cart?.items?.length > 0 && cartChoice === 'delete') {
      logTillEvent(
        cart.restoredFromScheduledOrder ? 'scheduledPutBack' : 'cartCleared',
        { cart }
      );
      const empty = { items: [], linkedCustomer: null, payment: null };
      setCart(empty);
      if (sellerId) handleUpdateSalesPointState(sellerId, 'cart', empty);
    }
    const kept = (pendingOrders || []).filter((o) => {
      if (parked[o.orderId] !== 'delete') return true;
      logTillEvent('parkedDeleted', { cart: o });
      return false;
    });
    if (kept.length !== (pendingOrders || []).length) {
      setPendingOrders(kept);
      if (sellerId)
        handleUpdateSalesPointState(sellerId, 'pending_orders', kept);
    }
    finishLogout();
  };
  const [isAnimating, setIsAnimating] = useState(false);
  const previousCartCountRef = useRef(0);
  const router = useRouter();

  useEffect(() => {
    const hasIncreased = cart?.items?.length > previousCartCountRef.current;

    if (!hasIncreased) {
      previousCartCountRef.current = cart?.items?.length;
      return;
    }

    const startTimer = setTimeout(() => {
      setIsAnimating(true);
    }, 0);

    const stopTimer = setTimeout(() => {
      setIsAnimating(false);
    }, 600);

    previousCartCountRef.current = cart?.items?.length;

    return () => {
      clearTimeout(startTimer);
      clearTimeout(stopTimer);
    };
  }, [cart?.items?.length]);

  const USERMENUITEMS = [
    {
      label: 'change password',
      onClick: () => router.push('/pages/account/sales-point/change-pin'),
    },
  ];

  // managers and admins can go back to their console and stay signed in
  const home = consoleHome(user);

  const handleDropDownClick = (e) => {
    e.stopPropagation();
    setUserMenuDropdown((prev) => !prev);
  };

  return (
    <div className="bg-brand-green flex items-center justify-between p-3 flex-row w-full px-10">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logo}
          alt={identity.name ? `${identity.name} logo` : 'Business logo'}
          title={identity.name || undefined}
          onError={() => setLogoFailed(logo)}
          className="h-12 w-12 rounded-md bg-white object-contain p-0.5"
        />
      ) : (
        <Image
          src="/assets/pos.png"
          alt="pos Logo"
          width={12}
          height={12}
          className="h-5 w-5 object-contain"
        />
      )}

      <div className="flex items-center space-x-2 text-lg">
        <Image
          src="/assets/logo_white.png"
          alt="pos Logo"
          width={331}
          height={322}
          className="object-contain"
          style={{ width: 40, height: 'auto' }}
        />

        <strong className="text-white">POS</strong>
      </div>

      {/* Navigation Menu */}
      <nav className={`rounded-xl ${style}`}>
        <ul className="flex space-x-6">
          {(menuItems || []).map((item) => (
            <motion.div
              animate={
                isAnimating && item.name === 'cart'
                  ? {
                      scale: [1, 1.5, 0.9, 1.1, 1],
                      rotate: [0, -10, 10, -5, 0],
                    }
                  : {}
              }
              transition={{
                duration: 0.6,
                ease: 'easeInOut',
              }}
              key={item.name}
              className={`cursor-pointer font-bold flex items-center space-x-2 py-3 px-2 relative ${
                activeMenuItem === item.name
                  ? 'border-2 border-brand-green text-brand-green px-2 rounded-md shadow-md'
                  : ''
              }`}
              onClick={() => setActiveMenuItem(item.name)}
            >
              {item.iconPath && (
                <div>
                  <Image
                    src={
                      activeMenuItem === item.name
                        ? item.iconPath.active
                        : mode === 'dark'
                          ? item.iconPath.light
                          : item.iconPath.dark
                    }
                    alt={`${item.name} icon`}
                    width={25}
                    height={25}
                    className="h-[25px] w-[25px] object-contain"
                  />
                </div>
              )}
              <span>{item.label}</span>

              {/* Cart Badge */}
              {item.name === 'cart' && cart?.items?.length > 0 && (
                <motion.div
                  className={`absolute -top-1 -right-2 bg-error text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center`}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  key={cart?.items.length}
                >
                  {cart?.items.length}
                </motion.div>
              )}
            </motion.div>
          ))}
        </ul>
      </nav>

      {/* User Profile Section */}
      <div
        onClick={handleDropDownClick}
        className={`h-full flex items-center space-x-2 relative p-1 rounded-md cursor-pointer ${userMenuDropdown ? (mode === 'light' ? 'border border-gray-border' : ' border border-black') : 'border-none'}`}
      >
        {user?.profilePictureUrl ? (
          <Image
            src={user?.profilePictureUrl}
            alt="User Avatar"
            width={30}
            height={30}
            className="border bg-text-white rounded-full h-10 w-10 object-contain"
          />
        ) : (
          <span className="w-10 h-10 bg-gray-500 rounded-full flex items-center justify-center text-white font-bold border">
            {initials(user?.fullName, 'SU')}
          </span>
        )}
        <span className="text-text-white text-sm font-semibold">
          {firstName(user?.fullName, 'Seller')}
        </span>
        <span>
          {userMenuDropdown ? (
            <FaChevronCircleDown className="text-white" />
          ) : (
            <FaChevronCircleLeft className="text-white" />
          )}
        </span>

        {/* User menu Dropdown */}
        {userMenuDropdown && (
          <ul
            className={`w-full absolute top-10 right-0 ${style} z-50 h-[200px] p-1 rounded-b-md shadow-gray-border shadow-sm`}
          >
            <ul className="h-[80%] overflow-y-auto scrollbar-thin">
              {USERMENUITEMS.map((item, index) => (
                <li
                  key={index}
                  onClick={(e) => {
                    e.stopPropagation();
                    item.onClick();
                  }}
                  className="bg-inherit pt-2 text-center cursor-pointer px-1 border-b text-wrap hover:text-brand-green hover:border-brand-green"
                >
                  {item.label}
                </li>
              ))}
            </ul>

            {/* Logout Button */}
            <li
              onClick={handleLogout}
              className="flex flex-row justify-center items-center font-semibold text-error hover:underline py-1 rounded-md cursor-pointer space-x-2 w-full my-2"
            >
              <FaDoorOpen />
              <span>Logout</span>
            </li>
          </ul>
        )}
      </div>
      {askLogout && (
        <LogoutOrdersModal
          cart={cart}
          pendingOrders={pendingOrders}
          busy={loggingOut}
          onCancel={() => setAskLogout(false)}
          onDone={handleLogoutChoices}
        />
      )}
    </div>
  );
};

export default HeadBar;
