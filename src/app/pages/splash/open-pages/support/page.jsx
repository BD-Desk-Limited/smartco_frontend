'use client';
// @search-title Chatbox
// @search complaint, complain, support, help, chat with SmartCo, problem, report a problem
import React, { Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Chatbox from '@/components/support/Chatbox';
import { useCompanyData } from '@/contexts/companyDataContext';

/*
  The Chatbox without signing in (the welcome page's chat button): on a device the business
  trusts, staff tell SmartCo about a problem; ?c=&t= (the link SmartCo emails) opens one complaint
  on any device.
*/
function SupportPage() {
  const params = useSearchParams();
  const { companyData } = useCompanyData();
  const caseId = params.get('c');
  const token = params.get('t');
  const link = useMemo(
    () => (caseId && token ? { caseId, token } : null),
    [caseId, token]
  );
  const companyId = companyData?.id;
  const deviceToken = companyData?.authorizationToken;
  const device = useMemo(
    () => (companyId && deviceToken ? { companyId, deviceToken } : null),
    [companyId, deviceToken]
  );

  if (!companyData?.isLoaded && !link)
    return <div className="p-6 text-sm">Loading…</div>;
  if (!device && !link)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="max-w-md text-sm leading-relaxed">
          The Chatbox works on a device your business trusts, or signed in. Sign
          in to tell SmartCo about a problem.
        </p>
        <Link
          href="/pages/auth/login"
          className="rounded-md bg-brand-blue px-6 py-3 text-sm font-bold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  return <Chatbox mode="device" device={device} link={link} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div className="p-6 text-sm">Loading…</div>}>
      <SupportPage />
    </Suspense>
  );
}
