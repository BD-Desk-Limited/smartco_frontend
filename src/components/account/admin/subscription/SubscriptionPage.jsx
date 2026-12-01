'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FaCreditCard } from 'react-icons/fa';
import Header from '@/components/account/admin/shell/AdminHeader';
import SubHeader from '@/components/account/admin/shell/SubHeader';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';
import Spinner from '@/components/account/common/Spinner';
import { useAuth } from '@/contexts/authContext';
import { getUserService } from '@/services/authServices';
import {
  fetchSubscriptionService,
  verifyPaymentService,
} from '@/services/subscriptionServices';
import { SUBSCRIPTION_PATH } from '@/utilities/planFeatures';
import CurrentPlan from './CurrentPlan';
import PlanPicker from './PlanPicker';
import SubscriptionHistory from './SubscriptionHistory';
import AccountActions from './AccountActions';
import { formatPlanDate } from './subscriptionFormat';

// what to say once Paystack has sent the admin back (?reference=...)
const paymentNotice = ({ status, failureReason, subscription }) => {
  if (status === 'success') {
    const plan = subscription?.plan;
    return {
      tone: 'success',
      text: plan?.active
        ? `Payment received. You are on ${plan.name} until ${formatPlanDate(plan.endsAt)}.`
        : 'Payment received.',
    };
  }
  if (status === 'failed') {
    return {
      tone: 'error',
      text: `The payment did not go through${failureReason ? `: ${failureReason}` : '.'} You have not been charged for a plan.`,
    };
  }
  return {
    tone: 'info',
    text: 'Your payment is still being confirmed. This page will show the new plan as soon as it is.',
  };
};

const NOTICE_TONES = {
  success: 'bg-green-50 text-green-900 border-green-200',
  error: 'bg-red-50 text-red-900 border-red-200',
  info: 'bg-blue-50 text-blue-900 border-blue-200',
};

const SubscriptionContent = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  const reference =
    searchParams.get('reference') || searchParams.get('trxref') || null;
  const highlight = searchParams.get('plan');
  const { user, setUser } = useAuth();

  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const [notice, setNotice] = useState(null);
  const requestKey = `${reference || ''}|${attempt}`;
  const loading = result.key !== requestKey;

  // the plan lives on the signed-in user too (menus, notices, plan.has): reload it after a change
  const refreshUser = useCallback(async () => {
    const response = await getUserService(sessionStorage.getItem('token'));
    if (response?.data) setUser(response.data);
  }, [setUser]);

  useEffect(() => {
    let live = true;
    (async () => {
      if (reference) {
        const verified = await verifyPaymentService(reference);
        if (!live) return;
        setNotice(
          verified.error
            ? { tone: 'error', text: verified.error }
            : paymentNotice(verified.data)
        );
        if (verified.data?.status === 'success') refreshUser();
        // drop ?reference so a refresh does not check it again
        router.replace(SUBSCRIPTION_PATH);
        if (verified.data?.subscription) {
          setResult({
            key: requestKey,
            data: verified.data.subscription,
            error: null,
          });
          return;
        }
      }
      const response = await fetchSubscriptionService();
      if (!live) return;
      setResult({
        key: requestKey,
        data: response.data || null,
        error: response.error || null,
      });
    })();
    return () => {
      live = false;
    };
  }, [requestKey, reference, router, refreshUser]);

  const onChanged = (data) => {
    if (data) setResult((r) => ({ ...r, data }));
    refreshUser();
  };

  const data = result.data;

  return (
    <div className="flex flex-col gap-4 p-3 md:p-6 max-w-6xl w-full mx-auto">
      {notice && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-3 text-sm ${NOTICE_TONES[notice.tone]}`}
        >
          {notice.text}
        </div>
      )}

      {!data && loading && <Spinner />}

      {!data && !loading && result.error && (
        <div className="bg-white rounded-xl p-6 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-red-700">{result.error}</p>
          <button
            type="button"
            onClick={() => setAttempt((a) => a + 1)}
            className="px-4 py-2 rounded-md bg-brand-blue text-white text-sm"
          >
            Try again
          </button>
        </div>
      )}

      {data && (
        <>
          <CurrentPlan data={data} onChanged={onChanged} />
          <PlanPicker data={data} highlight={highlight} />
          <SubscriptionHistory data={data} />
          <AccountActions data={data} companyName={user?.companyName} />
        </>
      )}
    </div>
  );
};

const SubscriptionPage = () => {
  // the super admin, admins with Subscription_Management (or All_Access)
  const accessCheckFailed = PageAccessRequirement(
    'admin',
    'Subscription_Management'
  );
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="h-full overflow-y-auto w-full">
      <div className="w-full sticky top-0 z-[60]">
        <Header />
      </div>
      <SubHeader
        FirstComponents={<FaCreditCard className="mx-1 text-text-gray" />}
        title="Subscription"
      />
      <Suspense fallback={<Spinner />}>
        <SubscriptionContent />
      </Suspense>
    </div>
  );
};

export default SubscriptionPage;
