'use client';
import { useAuth } from '@/contexts/authContext';

/*
  The company's plan, as the server worked it out. Which features each plan includes lives only on
  the server (Backend configs/PLAN_AND_FEATURES.js; how it all fits and where to change what:
  Backend docs/PLANS_AND_BILLING.md). A whole page: <FeatureGate feature="..."> (common/).
  `user.plan` =
  { name, active, features, missing, kind, startDate, endsAt, daysLeft, upcoming, access }.

    const plan = usePlan();
    {plan.has('shifts') && <ShiftFilter />}
    {!plan.has('shifts') && <UpgradeHint feature="shifts" />}   // "Shifts: on Pro and above"

  name: 'Basic' .. 'Premium', or 'None' when no subscription is in force (Basic is the lowest
  plan, not "none"); null while the user is still loading. Nothing extra shows without a plan
  (not loaded yet, or offline at the sales point).

  needs(feature): the lowest plan that has it ('Pro'), or null when this plan already has it.
  missing: [{ feature, label, description, plan }], everything an upgrade would add.
  access: what this user may do (see accessOf on the server):
    { status: 'active' | 'grace' | 'locked', manage, reports, blocked, lapsedAt, graceEndsAt,
      graceDaysLeft }. Before it loads: treated as active, so nothing is hidden by mistake.
*/
const LOADING_ACCESS = {
  status: 'active',
  manage: false,
  reports: true,
  blocked: false,
  lapsedAt: null,
  graceEndsAt: null,
  graceDaysLeft: null,
};

export const usePlan = () => {
  const { user } = useAuth() || {};
  const plan = user?.plan || null;
  const features = Array.isArray(plan?.features) ? plan.features : [];
  const missing = Array.isArray(plan?.missing) ? plan.missing : [];
  return {
    ...(plan || {}),
    name: plan?.name || null,
    active: Boolean(plan?.active), // false on 'None' (and while loading)
    features,
    missing,
    access: plan?.access || LOADING_ACCESS,
    has: (feature) => features.includes(feature),
    needs: (feature) =>
      features.includes(feature)
        ? null
        : missing.find((m) => m.feature === feature)?.plan || null,
    describe: (feature) => missing.find((m) => m.feature === feature) || null,
  };
};

// the Subscription tab of My Profile (the old /admin/subscription page only forwards here, so
// Paystack's return address keeps working)
export const SUBSCRIPTION_PATH =
  '/pages/account/admin/my-profile?tab=subscription';

// SUBSCRIPTION_PATH with more query values: subscriptionLink({ plan: 'Pro' })
export const subscriptionLink = (params = {}) => {
  const extra = new URLSearchParams(params).toString();
  return extra ? `${SUBSCRIPTION_PATH}&${extra}` : SUBSCRIPTION_PATH;
};

// every tab, with `locked` on those whose feature the company's plan does not include (they show
// what the feature is and which plan has it). has: plan.has from usePlan() (utilities/planFeatures)
export const visibleNavsByPlanType = (navList, has) =>
  navList.map((nav) => ({
    ...nav,
    locked: Boolean(nav.feature) && !has(nav.feature),
  }));
