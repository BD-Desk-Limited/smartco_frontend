import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FaChevronDown } from 'react-icons/fa';
import { fetchUnreadCountMessagesService } from '@/services/stockTakeServices';
import { fetchMyCashPickupsService } from '@/services/cashPickupServices';
import { usePlan } from '@/utilities/planFeatures';
import { useAuth } from '@/contexts/authContext';

const UNREAD_EVERY_MS = 60000;
const CASH_EVERY_MS = 30000;

const SubHeadbar = ({
  searchTerm,
  setSearchTerm,
  setScanMode,
  searchRef,
  filterValue,
  setFilterValue,
  filterRef,
  mode,
  lightThemeStyle,
  darkThemeStyle,
  pendingOrders,
  scheduledOrdersForToday,
  setActiveMenuItem,
  activeMenuItem,
  workBranch,
  onlineDueCount = 0,
  onlineAttention = false,
}) => {
  // unread messages on this person's stock counts (a manager's reply, a count sent back): shown on
  // the Stock menu and its Count stock item; checked every minute, on coming back to the tab, and
  // on moving between screens (e.g. after reading them)
  // what the company's plan has (offline the plan is not known: everything is offered)
  const plan = usePlan();
  const allows = (feature) => !plan.name || plan.has(feature);
  // managers and admins (their own role; offline it rides on the sales point token as consoleRole)
  const { user } = useAuth();
  const manages = ['manager', 'admin'].some(
    (role) => user?.role === role || user?.consoleRole === role
  );
  const counting = allows('stock_takes');
  const branch = workBranch?._id ? String(workBranch._id) : null;
  const [unread, setUnread] = useState({ branch: null, count: 0 });
  useEffect(() => {
    if (!branch || !counting) return undefined;
    let live = true;
    const check = () =>
      fetchUnreadCountMessagesService(branch).then((r) => {
        if (live && !r.error) setUnread({ branch, count: r.data?.unread || 0 });
      });
    check();
    const every = setInterval(check, UNREAD_EVERY_MS);
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      live = false;
      clearInterval(every);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [branch, activeMenuItem, counting]);
  const unreadCount = unread.branch === branch ? unread.count : 0;

  // cash pickups waiting for this cashier (a manager asked for cash, or counted differently):
  // checked every 30 seconds and on moving between screens
  const cashOn = Boolean(plan.name) && plan.has('cash_reconciliation');
  const [cash, setCash] = useState({ branch: null, count: 0 });
  useEffect(() => {
    if (!branch || !cashOn) return undefined;
    let live = true;
    const check = () =>
      fetchMyCashPickupsService(branch).then((r) => {
        if (live && !r.error) {
          setCash({ branch, count: r.data?.attention || 0 });
        }
      });
    check();
    const every = setInterval(check, CASH_EVERY_MS);
    return () => {
      live = false;
      clearInterval(every);
    };
  }, [branch, activeMenuItem, cashOn]);
  const cashCount = cash.branch === branch ? cash.count : 0;

  // the Stock menu (waste, counting; more stock tools can be added to its items)
  const [openMenu, setOpenMenu] = useState(null);
  const menuRef = useRef(null);
  useEffect(() => {
    if (!openMenu) return undefined;
    const close = (e) => {
      if (!menuRef.current?.contains(e.target)) setOpenMenu(null);
    };
    const onKey = (e) => e.key === 'Escape' && setOpenMenu(null);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  //mapping utility buttons to their respective actions, values and styles for easier management and scalability
  const utilityButtons = [
    // Note: Do not change the keys as they are used to determine which content to show in the main area. for Consistency across the application, only change the label and onClick actions as needed.
    {
      label: 'Pending Orders',
      key: 'pending-orders',
      onClick: () => setActiveMenuItem('pending-orders'),
      showBadge: pendingOrders?.length > 0,
      badgeContent: pendingOrders?.length,
      badgeStyle:
        'absolute -top-1 -right-2 bg-error text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center',
    },
    allows('scheduled_orders') && {
      label: 'Scheduled Orders for today',
      key: 'scheduled-orders-for-today',
      onClick: () => {
        setActiveMenuItem('scheduled-orders-for-today');
      },
      // in-store orders for today (when passed) and online orders due soon
      showBadge: (scheduledOrdersForToday?.length || 0) + onlineDueCount > 0,
      badgeContent: (scheduledOrdersForToday?.length || 0) + onlineDueCount,
      // an online order to accept now: a pulsing red dot
      attention: onlineAttention,
      badgeStyle:
        'absolute -top-1 -right-2 bg-error text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center',
    },
    // cash out of the drawer: handed to a manager, the drawer count (a manager signs it too)
    cashOn && {
      label: 'Cash',
      key: 'cash',
      onClick: () => setActiveMenuItem('cash'),
      showBadge: cashCount > 0,
      badgeContent: cashCount,
      badgeStyle:
        'absolute -top-1 -right-2 bg-error text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center',
    },
    {
      // stock tools: each opens in the main area
      label: 'Stock',
      key: 'stock',
      items: [
        // stock lost at the branch: a manager approves it before it comes off the stock
        { label: 'Record waste', key: 'waste' },
        // counting a work station (or store) during a stock take; a manager approves it
        counting && {
          label: 'Count stock',
          key: 'stock-count',
          badge: unreadCount,
        },
        // this till's offline sales and product list (managers and admins)
        manages && { label: 'Unsynced data', key: 'unsynced-data' },
      ].filter(Boolean),
      showBadge: unreadCount > 0,
      badgeContent: unreadCount > 99 ? '99+' : unreadCount,
      badgeStyle:
        'absolute -top-1 -right-2 bg-error text-white text-xs font-bold rounded-full min-w-6 h-6 px-1 flex items-center justify-center',
    },
  ].filter(Boolean);

  // mapping filter options for easier management and scalability
  const filterOptions = [
    { label: 'All Products', value: 'all products' },
    { label: 'In Stock', value: 'in stock' },
    { label: 'Out of Stock', value: 'out of stock' },
    { label: 'Low Stock', value: 'low stock' },
    { label: 'Discontinued', value: 'discontinued' },
  ];

  return (
    <div className="p-4 border-b border-gray-border w-full flex flex-row justify-between items-center sticky top-0 z-10 bg-opacity-95 backdrop-blur-lg">
      {/* Top Search and filter bar */}
      <div className="flex flex-row items-center">
        {/* Search input */}
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => setScanMode(false)}
          onBlur={() => setScanMode(true)}
          ref={searchRef}
          placeholder="Search items name, category or description..."
          className={`w-80 p-2 border border-gray-border rounded-md outline-none focus:ring-2 focus:ring-brand-green ${mode === 'light' ? lightThemeStyle : darkThemeStyle}`}
        />

        {/* Available products filter */}
        <select
          className={`ml-4 p-2 border border-gray-border rounded-md outline-none focus:ring-2 focus:ring-brand-green ${mode === 'light' ? lightThemeStyle : darkThemeStyle}`}
          value={filterValue}
          ref={filterRef}
          onFocus={() => setScanMode(false)}
          onBlur={() => setScanMode(true)}
          onChange={(e) => setFilterValue(e.target.value)}
        >
          {filterOptions.map((option) => (
            <option
              key={option.value}
              value={option.value}
              className={mode === 'light' ? lightThemeStyle : darkThemeStyle}
            >
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {/* action buttons */}
      <div className="inline-flex ml-4 space-x-2">
        {utilityButtons.map((button) =>
          button.items ? (
            <div key={button.label} className="relative" ref={menuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={openMenu === button.key}
                onClick={() =>
                  setOpenMenu((m) => (m === button.key ? null : button.key))
                }
                aria-label={
                  button.showBadge
                    ? `${button.label}, ${button.badgeContent} unread`
                    : undefined
                }
                className={`relative px-2 py-2 rounded-md hover:border-brand-green hover:shadow-inner border-2 border-gray-border flex items-center gap-2 transition-colors duration-200 ${
                  button.items.some((i) => i.key === activeMenuItem)
                    ? 'bg-brand-green text-white'
                    : ''
                }`}
              >
                {button.label} <FaChevronDown className="text-xs" />
                {button.showBadge && (
                  <motion.span
                    className={button.badgeStyle}
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                  >
                    {button.badgeContent}
                  </motion.span>
                )}
              </button>
              {openMenu === button.key && (
                <div
                  role="menu"
                  className={`absolute right-0 mt-1 min-w-[11rem] rounded-md border border-gray-border shadow-lg z-20 overflow-hidden ${mode === 'light' ? lightThemeStyle : darkThemeStyle}`}
                >
                  {button.items.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenu(null);
                        setActiveMenuItem(item.key);
                      }}
                      className={`flex w-full items-center justify-between gap-3 text-left px-3 py-2 hover:bg-brand-green hover:text-white ${
                        activeMenuItem === item.key ? 'font-semibold' : ''
                      }`}
                    >
                      {item.label}
                      {item.badge > 0 && (
                        <span
                          className="min-w-5 h-5 px-1.5 rounded-full bg-error text-white text-[11px] font-bold flex items-center justify-center"
                          aria-label={`${item.badge} unread`}
                        >
                          {item.badge > 99 ? '99+' : item.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button
              key={button.label}
              className={`
              px-2 py-2 rounded-md hover:border-brand-green hover:shadow-inner border-2 border-gray-border relative
              ${
                activeMenuItem === button.key ? 'bg-brand-green text-white' : ''
              } transition-colors duration-200
            `}
              onClick={button.onClick}
            >
              <span>{button.label}</span>
              {button.attention && (
                <span
                  className="absolute -top-1.5 -left-1.5 flex h-4 w-4"
                  aria-label="Needs attention"
                >
                  <span className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75 motion-safe:animate-ping" />
                  <span className="relative inline-flex h-4 w-4 rounded-full bg-red-600 border-2 border-white" />
                </span>
              )}
              {/* Badge */}
              {button.showBadge && (
                <motion.div
                  className={`${button.badgeStyle}`}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                >
                  {button.badgeContent}
                </motion.div>
              )}
            </button>
          )
        )}
      </div>
    </div>
  );
};

export default SubHeadbar;
