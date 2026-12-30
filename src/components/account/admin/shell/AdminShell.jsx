'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/authContext';
import { useSetup } from '@/contexts/setupContext';
import { usePlan, SUBSCRIPTION_PATH } from '@/utilities/planFeatures';
import AdminSideBar from './AdminSideBar';
import MobileAdminNav from './MobileAdminNav';
import { ADMIN_BASE_PATH, pageOpenWithoutPlan } from './adminMenu';
import NonSetupAdminDisplay from '../dashboard/components/setups/NonSetupAdminDisplay';
import PlanNotice from '../subscription/PlanNotice';
import ReactivateAccount from '../subscription/ReactivateAccount';
import Spinner from '../../common/Spinner';
import {
  PageDescriptionBar,
  PageDescriptionProvider,
} from '../../common/PageDescriptionSlot';

// Admin pages that must render on their own, without the menus.
// Each entry gets the pathname; return true to leave the page bare.
const EXCLUDED = [
  // Company setup wizard and its loading/offline/error screens: the dashboard
  // URL shows these until setup is finished, and they are full-screen flows.
  ({ pathname, setupComplete }) =>
    pathname.replace(/\/+$/, '') === ADMIN_BASE_PATH && setupComplete !== true,
  // Help (the Chatbox to SmartCo): full screen, with its own "Go to Dashboard"
  ({ pathname }) => pathname.startsWith(`${ADMIN_BASE_PATH}/help`),
];

// Frame for every page under /pages/account/admin:
// - md and up: the collapsible blue sidebar on the left
// - phones: a bottom tab bar + "More" sheet
// The page itself scrolls inside <main>, so sticky headers stick to the top of it.
// Under <main> (never over it): the page description bar (md and up) and the
// phone bottom bar, so nothing in the page can end up hidden behind them.
//
// Pages are always rendered in the same spot in the tree, whether or not the
// menus show, so they are never remounted when auth/setup finishes loading.
//
// Deactivated company (user.companyActive false): only its super admin can sign in; they see the
// Reactivate screen instead of any page.
// No plan in force (user.plan.access, from the server): admins who cannot manage the subscription
// get the "subscription needed" screen instead of any page; those who can are kept to the
// Subscription page (and Reports during the grace days). See canSeeMenu / pageOpenWithoutPlan.
const AdminShell = ({ children }) => {
  const pathname = usePathname() || '';
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const { setupComplete } = useSetup();
  const { access } = usePlan();

  const isAdmin = !isLoading && user?.role === 'admin';
  // a deactivated company: only its super admin gets in, and sees nothing but the way back
  const deactivated = isAdmin && user?.companyActive === false;
  const noPlan =
    isAdmin &&
    !deactivated &&
    Boolean(user?.plan) &&
    access.status !== 'active';
  const blocked = noPlan && access.blocked;
  const offLimits =
    noPlan && !blocked && !pageOpenWithoutPlan(pathname, access);

  React.useEffect(() => {
    if (offLimits) router.replace(SUBSCRIPTION_PATH);
  }, [offLimits, router]);

  const showMenus =
    isAdmin && // non-admins get the page's own "no access" screen
    !blocked &&
    !deactivated &&
    !EXCLUDED.some((rule) => rule({ pathname, setupComplete }));

  return (
    <PageDescriptionProvider>
      <div className="flex flex-row h-dvh w-full overflow-hidden bg-background-1">
        {showMenus && (
          <div className="hidden md:block h-full shrink-0">
            <AdminSideBar />
          </div>
        )}
        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          <main
            id="admin-main"
            className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar"
          >
            {deactivated ? (
              <ReactivateAccount />
            ) : blocked ? (
              <NonSetupAdminDisplay reason="subscription" />
            ) : offLimits ? (
              <Spinner />
            ) : (
              <>
                {/* PlanNotice reads ?tab= (useSearchParams), so it needs its own Suspense */}
                {isAdmin && (
                  <React.Suspense fallback={null}>
                    <PlanNotice />
                  </React.Suspense>
                )}
                {children}
              </>
            )}
          </main>
          <PageDescriptionBar />
          {showMenus && <MobileAdminNav />}
        </div>
      </div>
    </PageDescriptionProvider>
  );
};

export default AdminShell;
