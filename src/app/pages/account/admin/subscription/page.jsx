'use client';
// @search-hide (only forwards to the Subscription tab of My Profile)
// The subscription is a tab of My Profile now. This address stays because Paystack sends payers
// back here (?reference=...): forward to the tab, keeping the query.
import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Spinner from '@/components/account/common/Spinner';
import { subscriptionLink } from '@/utilities/planFeatures';

const Forward = () => {
  const router = useRouter();
  const searchParams = useSearchParams();
  useEffect(() => {
    router.replace(
      subscriptionLink(Object.fromEntries(searchParams.entries()))
    );
  }, [router, searchParams]);
  return <Spinner />;
};

const page = () => (
  <Suspense fallback={<Spinner />}>
    <Forward />
  </Suspense>
);

export default page;
