'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { FaTimes } from 'react-icons/fa';
import { usePlan, SUBSCRIPTION_PATH } from '@/utilities/planFeatures';
import { formatPlanDate } from './subscriptionFormat';

const ENDING_SOON_DAYS = 7;
const DISMISS_KEY = 'planNoticeDismissed';

const readDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
};

/*
  One line at the top of admin pages, for those who manage the subscription:
  no plan (grace / locked), a trial running, or a plan ending soon that will not renew.
  The warnings while a plan is still running can be closed for the session; "no plan" cannot.
*/
const PlanNotice = () => {
  const plan = usePlan();
  const pathname = usePathname() || '';
  const searchParams = useSearchParams();
  const [dismissed, setDismissed] = useState(readDismissed);
  const { access } = plan;
  if (!plan.name || !access.manage) return null;

  // the Subscription tab of My Profile (SUBSCRIPTION_PATH)
  const onSubscriptionPage =
    pathname.startsWith(SUBSCRIPTION_PATH.split('?')[0]) &&
    searchParams.get('tab') === 'subscription';
  let notice = null;

  if (access.status === 'grace') {
    notice = {
      tone: 'amber',
      text: `Your subscription ended on ${formatPlanDate(access.lapsedAt)}. Only reports and this subscription stay open, until ${formatPlanDate(access.graceEndsAt)} (${access.graceDaysLeft} ${access.graceDaysLeft === 1 ? 'day' : 'days'} left). Subscribe again to bring everything back.`,
      cta: 'Choose a plan',
    };
  } else if (access.status === 'locked') {
    notice = {
      tone: 'red',
      text: `Your subscription ended on ${formatPlanDate(access.lapsedAt)}. Subscribe again to use your account, or ask us for a copy of your data.`,
      cta: 'Choose a plan',
    };
  } else if (plan.kind === 'trial' && !plan.upcoming) {
    notice = {
      tone: 'blue',
      closable: true,
      text: `You are on a free ${plan.name} trial: ${plan.daysLeft} ${plan.daysLeft === 1 ? 'day' : 'days'} left. Choose a plan to keep using SmartCo after ${formatPlanDate(plan.endsAt)}.`,
      cta: 'Choose a plan',
    };
  } else if (
    plan.daysLeft !== null &&
    plan.daysLeft <= ENDING_SOON_DAYS &&
    !plan.renews &&
    !plan.upcoming
  ) {
    notice = {
      tone: 'amber',
      closable: true,
      text: `Your ${plan.name} plan ends on ${formatPlanDate(plan.endsAt)} and will not renew.`,
      cta: 'Renew',
    };
  }

  if (!notice || (notice.closable && dismissed)) return null;

  const tones = {
    amber: 'bg-amber-50 text-amber-900 border-amber-200',
    red: 'bg-red-50 text-red-900 border-red-200',
    blue: 'bg-blue-50 text-blue-900 border-blue-200',
  };

  const close = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // private window: it just comes back on the next page
    }
    setDismissed('1');
  };

  return (
    <div
      role="status"
      className={`flex flex-row items-start md:items-center gap-3 px-4 py-2 text-sm border-b ${tones[notice.tone]}`}
    >
      <p className="flex-1 min-w-0">{notice.text}</p>
      {!onSubscriptionPage && (
        <Link
          href={SUBSCRIPTION_PATH}
          className="shrink-0 font-semibold underline underline-offset-2"
        >
          {notice.cta}
        </Link>
      )}
      {notice.closable && (
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="shrink-0 p-1 opacity-70 hover:opacity-100"
        >
          <FaTimes />
        </button>
      )}
    </div>
  );
};

export default PlanNotice;
