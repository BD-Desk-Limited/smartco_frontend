'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  FaCashRegister,
  FaDatabase,
  FaExclamationCircle,
  FaMoneyCheckAlt,
  FaPlusCircle,
  FaShippingFast,
} from 'react-icons/fa';
import { useAuth } from '@/contexts/authContext';
import Greeting from '@/components/account/admin/dashboard/components/Greeting';
import PageDescription from '@/components/account/common/PageDescription';
import { listDeclarations } from '@/services/cashDeclarationServices';
import { ymd } from '@/components/account/common/cash-reconciliation/cashRecHelpers';
import { MANAGER_BASE_PATH } from './shell/MANAGER_MENU';
import StockAlertsCard from '@/components/account/admin/dashboard/components/StockAlertsCard';
import TransfersTodayCard from '@/components/account/admin/dashboard/components/TransfersTodayCard';
import StockTakeCard from '@/components/account/admin/dashboard/components/StockTakeCard';
import ShiftRemindersCard from '@/components/account/admin/dashboard/components/ShiftRemindersCard';
import OngoingShiftsCard from '@/components/account/admin/dashboard/components/OngoingShiftsCard';
import ExpiringStockCard from '@/components/account/admin/dashboard/components/ExpiringStockCard';
import SalesProfitCard from '@/components/account/admin/dashboard/components/SalesProfitCard';
import CostAlertsCard from '@/components/account/admin/dashboard/components/CostAlertsCard';
import MonthOutlookCard from '@/components/account/admin/dashboard/components/MonthOutlookCard';
import StaffFlagsCard from '@/components/account/admin/dashboard/components/StaffFlagsCard';

// Shortcuts to the jobs managers do every day.
const QUICK_ACTIONS = [
  {
    label: 'Declare banking',
    href: `${MANAGER_BASE_PATH}/cash-reconciliation`,
    Icon: FaMoneyCheckAlt,
  },
  {
    label: 'Record a purchase',
    href: `${MANAGER_BASE_PATH}/purchases/new-purchase`,
    Icon: FaPlusCircle,
  },
  {
    label: 'Purchase orders',
    href: `${MANAGER_BASE_PATH}/purchases`,
    Icon: FaShippingFast,
  },
];

// the banking statuses a manager has to act on, and the ones waiting on someone else
const BANKING_TILES = [
  {
    status: 'changes_requested',
    label: 'Sent back by finance',
    tone: 'border-red-300 bg-red-50 text-red-800',
    urgent: true,
  },
  {
    status: 'not_started',
    label: 'Not declared yet',
    tone: 'border-amber-300 bg-amber-50 text-amber-800',
    urgent: true,
  },
  {
    status: 'draft',
    label: 'Drafts to submit',
    tone: 'border-blue-300 bg-blue-50 text-blue-800',
    urgent: true,
  },
  {
    status: 'submitted',
    label: 'Waiting on finance',
    tone: 'border-gray-300 bg-white text-gray-800',
  },
  {
    status: 'approved',
    label: 'Approved',
    tone: 'border-green-300 bg-green-50 text-green-800',
  },
];

const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return ymd(d);
};

// Banking over the last 7 days, for the manager's branches.
const BankingThisWeek = () => {
  const router = useRouter();
  const [summary, setSummary] = React.useState(null);
  const [error, setError] = React.useState(null);

  React.useEffect(() => {
    let live = true;
    listDeclarations('manager', { from: daysAgo(6), to: ymd() }).then(
      ({ data, error: err }) => {
        if (!live) return;
        if (err) setError(err);
        else setSummary(data.summary || {});
      }
    );
    return () => {
      live = false;
    };
  }, []);

  const toDo = BANKING_TILES.filter((t) => t.urgent).reduce(
    (n, t) => n + (summary?.[t.status] || 0),
    0
  );

  return (
    <section
      aria-label="Banking, last 7 days"
      className="rounded-xl bg-white border border-gray-border shadow-sm p-3 md:p-4 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-text-black">Banking, last 7 days</h2>
        {summary && (
          <span
            className={`inline-flex items-center gap-1 text-sm ${toDo ? 'text-red-700' : 'text-green-700'}`}
          >
            {toDo ? <FaExclamationCircle /> : null}
            {toDo
              ? `${toDo} day${toDo === 1 ? '' : 's'} need${toDo === 1 ? 's' : ''} you`
              : 'All up to date'}
          </span>
        )}
      </div>
      {error && <p className="text-sm text-error">{error}</p>}
      {!error && !summary && <p className="text-sm text-text-gray">Loading…</p>}
      {summary && (
        <ul className="grid grid-cols-2 md:grid-cols-5 gap-2">
          {BANKING_TILES.map((t) => (
            <li key={t.status}>
              <button
                type="button"
                onClick={() => router.push(`${CASH_REC}?status=${t.status}`)}
                className={`w-full rounded-lg border px-3 py-2 text-left hover:shadow-md ${t.tone}`}
              >
                <span className="block text-2xl font-bold">
                  {summary[t.status] || 0}
                </span>
                <span className="block text-xs">{t.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

// Placeholder dashboard for managers, in the same shape as the admin one.
const ManagerDashboard = () => {
  const { user } = useAuth();
  const router = useRouter();

  return (
    <div className="relative bg-background-1 min-h-full w-full">
      <PageDescription pageDescription="Your branches at a glance: what needs doing today, and shortcuts to the jobs you do every day." />
      <Greeting user={user} />

      <section aria-label="Quick actions" className="px-3 md:px-6 pt-4">
        <h2 className="text-sm font-semibold text-text-gray mb-2">
          Quick actions
        </h2>
        <ul className="grid grid-cols-3 gap-3">
          {QUICK_ACTIONS.map(({ label, href, Icon }) => (
            <li key={href}>
              <button
                type="button"
                onClick={() => router.push(href)}
                className="w-full min-h-20 rounded-xl bg-white border border-gray-border shadow-sm flex flex-col items-center justify-center gap-2 p-3 text-sm text-text-black hover:border-brand-green hover:shadow-md active:bg-gray-shadow10"
              >
                <Icon className="text-xl text-brand-green" />
                <span className="text-center leading-tight">{label}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* sales and gross profit at the manager's branches, against an earlier period */}
      <SalesProfitCard reportLink={`${MANAGER_BASE_PATH}/reports/profit`} />
      {/* Premium: this month's outlook and the costs that went up lately */}
      <MonthOutlookCard reportLink={`${MANAGER_BASE_PATH}/reports/profit`} />
      <CostAlertsCard reportLink={`${MANAGER_BASE_PATH}/reports/profit`} />
      {/* Pro: cashiers with something to talk about (the Cashier scorecard's flags) */}
      <StaffFlagsCard reportLink={`${MANAGER_BASE_PATH}/reports/staff`} />

      {/* items running low at the manager's branches (stock levels that alert) */}
      <StockAlertsCard reportLink={`${MANAGER_BASE_PATH}/reports/inventory`} />

      <ShiftRemindersCard />
      <OngoingShiftsCard shiftsLink={`${MANAGER_BASE_PATH}/my-shifts`} />
      {/* batches with stock that have expired or expire within 7 days */}
      <ExpiringStockCard
        reportLink={`${MANAGER_BASE_PATH}/reports/inventory`}
      />
      <div className="px-3 md:px-6 pt-4">
        <BankingThisWeek />
      </div>

      <div className="px-3 md:px-6 py-4 grid md:grid-cols-2 gap-3 items-start">
        <StockTakeCard />
        <TransfersTodayCard />
      </div>
    </div>
  );
};

export default ManagerDashboard;
