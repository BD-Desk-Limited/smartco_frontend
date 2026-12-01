'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/authContext';
import { getUserService } from '@/services/authServices';
import {
  activateCompanyService,
  requestDataService,
} from '@/services/subscriptionServices';
import { SUBSCRIPTION_PATH } from '@/utilities/planFeatures';
import { formatPlanDate } from './subscriptionFormat';

/*
  What the super admin of a deactivated company sees instead of any admin page (AdminShell, when
  user.companyActive is false). Only the super admin can sign in to a deactivated company, and the
  server lets them do just this: reactivate it, or ask us for a copy of the business data.
*/
const ReactivateAccount = () => {
  const router = useRouter();
  const { user, setUser, logOut } = useAuth();
  const [busy, setBusy] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [dataSent, setDataSent] = useState(false);

  const plan = user?.plan;
  const companyName = user?.companyName || 'your company';

  const reactivate = async () => {
    setBusy('activate');
    setFeedback(null);
    const response = await activateCompanyService(user.company);
    if (response.error) {
      setBusy(null);
      setFeedback({ error: true, text: response.error });
      return;
    }
    // reload the user (companyActive, plan): the shell then shows the account again
    const fresh = await getUserService(sessionStorage.getItem('token'));
    if (fresh?.data) setUser(fresh.data);
    setBusy(null);
    router.replace(SUBSCRIPTION_PATH);
  };

  const requestData = async () => {
    setBusy('data');
    setFeedback(null);
    const response = await requestDataService('');
    setBusy(null);
    setFeedback({
      error: Boolean(response.error),
      text: response.error || response.message,
    });
    if (!response.error) setDataSent(true);
  };

  return (
    <div className="min-h-full bg-background-1 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-white rounded-lg shadow-lg p-6 md:p-8 flex flex-col gap-6">
        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-2xl font-bold text-gray-900">
            {companyName} is deactivated
          </h1>
          <p className="text-gray-600">
            Hi {user?.fullName || 'there'}. Nobody else can sign in to this
            account while it is deactivated. All your business data has been
            kept
            {user?.companyDataKeptUntil
              ? ` until ${formatPlanDate(user.companyDataKeptUntil)}`
              : ''}
            , so you can pick up where you left off or request a copy of it.
            After that date it is deleted.
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex flex-col gap-2 text-sm text-blue-900">
          <p className="font-semibold">When you reactivate</p>
          <ul className="list-disc pl-5 flex flex-col gap-1">
            {plan?.active ? (
              <li>
                Your staff can sign in again straight away. You are on{' '}
                {plan.name}
                {plan.endsAt ? ` until ${formatPlanDate(plan.endsAt)}` : ''}.
              </li>
            ) : (
              <li>
                You have no plan in force, so your staff can sign in again once
                you subscribe. You will be taken to the Subscription page.
              </li>
            )}
            <li>
              Automatic renewal was turned off when the account was deactivated.
              You can turn it back on from the Subscription page.
            </li>
          </ul>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={reactivate}
            className="px-4 py-2 rounded-md bg-brand-green text-white hover:bg-green-shadow1 disabled:opacity-50"
          >
            {busy === 'activate'
              ? 'Reactivating…'
              : `Reactivate ${companyName}`}
          </button>
          <button
            type="button"
            disabled={Boolean(busy) || dataSent}
            onClick={requestData}
            className="px-4 py-2 rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            {busy === 'data'
              ? 'Sending…'
              : dataSent
                ? 'Data request sent'
                : 'Request a copy of my data instead'}
          </button>
        </div>

        {feedback && (
          <p
            role="status"
            className={`text-sm text-center ${feedback.error ? 'text-red-700' : 'text-green-800'}`}
          >
            {feedback.text}
          </p>
        )}

        <div className="border-t border-gray-200 pt-4 flex flex-col items-center gap-2 text-sm text-gray-600">
          <a
            href={`mailto:${process.env.NEXT_PUBLIC_SUPPORT_EMAIL}`}
            className="underline hover:text-gray-800"
          >
            Contact the SmartCo support team
          </a>
          <button
            type="button"
            onClick={() => logOut()}
            className="text-gray-500 hover:text-gray-700 underline"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReactivateAccount;
