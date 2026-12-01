'use client';
import { useAuth } from '@/contexts/authContext';

/*
  The company's plan, as the server worked it out. Which features each plan includes lives only on
  the server
  `user.plan` =
  { name, active, features, kind, startDate, endsAt, daysLeft, upcoming }.

    const plan = usePlan();
    {plan.has('shifts') && <ShiftFilter />}

  name: 'Basic' .. 'Premium', or 'None' when no subscription is in force (Basic is the lowest
  plan, not "none"); null while the user is still loading. Nothing extra shows without a plan
  (not loaded yet, or offline at the sales point).
*/
export const usePlan = () => {
  const { user } = useAuth() || {};
  const plan = user?.plan || null;
  const features = Array.isArray(plan?.features) ? plan.features : [];
  return {
    ...(plan || {}),
    name: plan?.name || null,
    active: Boolean(plan?.active), // false on 'None' (and while loading)
    features,
    has: (feature) => features.includes(feature),
  };
};
