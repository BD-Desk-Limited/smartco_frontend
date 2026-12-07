import React from 'react';
import { useCompanyData } from '@/contexts/companyDataContext';
import { useAuth } from '@/contexts/authContext';
import SalesPoint from './SalesPoint';
import SelectWorkBranch from './SelectWorkBranch';
import WarningModal from '../../common/WarningModal';
import { useRouter } from 'next/navigation';
import ErrorModal from '@/components/auth/commons/ErrorModal';
import Spinner from '../../common/Spinner';
import { useTheme } from '@/contexts/themeContext';
import ShiftManagement from './shift-management/ShiftManagement';
import { ShiftProvider } from './shift-management/ShiftContext';
import ShiftStation from './shift-management/ShiftStation';
import ProductionStation from './ProductionStation';
import ManagerPinGate, { PIN_OK_KEY } from './ManagerPinGate';
import { jwtDecode } from 'jwt-decode';
import { usePlan } from '@/utilities/planFeatures';

const SalesPointPage = () => {
  const router = useRouter();
  const { mode, setMode } = useTheme();
  const { companyData } = useCompanyData();
  const { user, logOutSalesPoint, isLoading } = useAuth();
  const plan = usePlan();
  // a manager here from their console: the sales point PIN first (ManagerPinGate)
  const [pinPassed, setPinPassed] = React.useState(false);
  const [activeMenuItem, setActiveMenuItem] = React.useState('sales-items');
  const [userBranchAccessWarning, setUserBranchAccessWarning] =
    React.useState(false);
  const [userBranchAccessWarningBranch, setUserBranchAccessWarningBranch] =
    React.useState(null);
  const [deviceNotAuthorizedForAnyBranch, setDeviceNotAuthorizedForAnyBranch] =
    React.useState(false);
  const [workBranch, setWorkBranch] = React.useState(null);

  const menuItems = [
    {
      name: 'sales-items',
      label: 'Sales Items',
      iconPath: {
        light: '/assets/window_white.png',
        dark: '/assets/window_dark.png',
        active: '/assets/window_green.png',
      },
    },
    {
      name: 'cart',
      label: 'Cart',
      iconPath: {
        light: '/assets/cart_white.png',
        dark: '/assets/cart_dark.png',
        active: '/assets/cart_green.png',
      },
    },
    {
      name: 'payment',
      label: 'Payment',
      iconPath: {
        light: '/assets/card_white.png',
        dark: '/assets/card_dark.png',
        active: '/assets/card_green.png',
      },
    },
  ];

  // Memoized list of branches accessible on the device to avoid unnecessary rerenders
  const branchesAccessibleOnDevice = React.useMemo(
    () => companyData?.allowedBranches || [],
    [companyData?.allowedBranches]
  );

  //generate work-branch key for localStorage based on user and device to prevent conflicts when user has access to same branch from multiple devices or multiple users use the same device
  const workBranchKey = `workBranch_${user?._id}`;

  const canUseBranch = (branchId) => {
    if (!branchId) return false;

    if (Array.isArray(user?.branch)) {
      return user.branch?.includes(branchId);
    }

    return false;
  };

  // Sync auth state on component mount to handle cases where user might have logged in from another tab or refreshed the page
  React.useEffect(() => {
    if (isLoading) return; // Wait for auth state to finish loading

    const checkWorkBranchInLocalStorage = () => {
      const existingWorkBranch = localStorage.getItem(workBranchKey);
      const parsedWorkBranch = existingWorkBranch
        ? JSON.parse(existingWorkBranch)
        : null;
      if (
        parsedWorkBranch &&
        user.branch?.includes(parsedWorkBranch._id) &&
        branchesAccessibleOnDevice?.some(
          (branch) => branch._id === parsedWorkBranch._id
        )
      ) {
        setWorkBranch(parsedWorkBranch);
      }
    };

    checkWorkBranchInLocalStorage();
  }, [user, isLoading, branchesAccessibleOnDevice, workBranchKey]);

  const darkThemeStyle = `bg-[#242424] text-text-white`;
  const lightThemeStyle = `bg-white text-text-black`;

  const handleWorkBranchSelect = (branch_obj) => {
    // check if user has access to the branch
    if (!canUseBranch(branch_obj?._id)) {
      setUserBranchAccessWarning(true);
      setUserBranchAccessWarningBranch(branch_obj);
    } else {
      setWorkBranch(branch_obj);
      localStorage.setItem(workBranchKey, JSON.stringify(branch_obj));
    }
  };

  // Device authorization for branches check
  const noBranches =
    !branchesAccessibleOnDevice || branchesAccessibleOnDevice.length === 0;

  React.useEffect(() => {
    if (noBranches && !deviceNotAuthorizedForAnyBranch) {
      setDeviceNotAuthorizedForAnyBranch(true);
    } else if (!noBranches && deviceNotAuthorizedForAnyBranch) {
      setDeviceNotAuthorizedForAnyBranch(false);
    }
  }, [noBranches, deviceNotAuthorizedForAnyBranch]);

  //if only one branch is accessible on the device, auto select it as workBranch if user has access
  React.useEffect(() => {
    if (branchesAccessibleOnDevice?.length === 1) {
      const singleBranch = branchesAccessibleOnDevice[0];
      let userHasAccess = false;

      if (Array.isArray(user?.branch)) {
        userHasAccess = user.branch?.includes(singleBranch._id);
      }

      if (userHasAccess) {
        setWorkBranch(singleBranch);
        localStorage.setItem(workBranchKey, JSON.stringify(singleBranch));
      } else {
        setUserBranchAccessWarning(true);
        setUserBranchAccessWarningBranch(singleBranch);
      }
    }
  }, [branchesAccessibleOnDevice, user, workBranchKey]);

  if (!companyData || !companyData.allowedBranches || isLoading || !user) {
    return <Spinner />;
  }

  // signed in at the sales point (staff ID + PIN): its token says 'seller'; from the console it
  // says their own role, and they are asked for their PIN once in this tab
  const tokenRole = (() => {
    try {
      return jwtDecode(sessionStorage.getItem('token') || '')?.role || null;
    } catch {
      return null;
    }
  })();
  const pinRemembered = (() => {
    try {
      return sessionStorage.getItem(PIN_OK_KEY(user._id)) === '1';
    } catch {
      return false;
    }
  })();
  const needsPin =
    ['manager', 'admin'].includes(user.role) &&
    tokenRole !== 'seller' &&
    !pinPassed &&
    !pinRemembered;

  return (
    // the till's shift (shifts on at the branch: nothing happens until a shift is open)
    <ShiftProvider branchId={workBranch?._id} userId={user._id}>
      <div>
        <div
          className={`relative w-full h-full overflow-hidden ${mode === 'light' ? lightThemeStyle : darkThemeStyle}`}
        >
          {needsPin && (
            <ManagerPinGate
              user={user}
              passed={() => setPinPassed(true)}
              style={mode === 'light' ? lightThemeStyle : darkThemeStyle}
            />
          )}
          {/* Select Branch */}
          {branchesAccessibleOnDevice.length > 0 && !workBranch && (
            <div
              className={`absolute top-0 left-0 w-full h-full bg-black bg-opacity-70 flex items-center justify-center z-50`}
            >
              <SelectWorkBranch
                branchesAccessibleOnDevice={branchesAccessibleOnDevice}
                handleWorkBranchSelect={handleWorkBranchSelect}
                logOutSalesPoint={logOutSalesPoint}
                style={mode === 'light' ? lightThemeStyle : darkThemeStyle}
              />
            </div>
          )}

          {/* User Branch Access Warning Modal */}
          {userBranchAccessWarning && (
            <div
              className={`absolute top-0 left-0 w-full h-full bg-black bg-opacity-100 flex items-center justify-center z-50`}
            >
              <WarningModal
                title="Access Denied"
                message={`Sorry, you do not have access to ${userBranchAccessWarningBranch?.name}, kindly contact your admin for assistance`}
                onClick={() => {
                  setWorkBranch(null);
                  setUserBranchAccessWarning(false);
                }}
                onClose={() => router.push(`/pages/auth/login/sales-point`)}
                button1Text={`Choose another branch`}
                button2Text={`Logout`}
              />
            </div>
          )}

          {/* No Branches Authorized for Device */}
          {deviceNotAuthorizedForAnyBranch && (
            <div
              className={`absolute top-0 left-0 w-full h-full bg-black bg-opacity-100 flex items-center justify-center z-50`}
            >
              <ErrorModal
                title="Unauthorized Device"
                message={`Sorry, this device is not authorized for any branch use, kindly contact your admin for assistance`}
                buttonStyle={`bg-error text-white`}
                onClose={logOutSalesPoint}
              />
            </div>
          )}

          {/* check if the branch the user has logged into is active */}
          {workBranch && workBranch.status !== 'active' && (
            <div
              className={`absolute top-0 left-0 w-full h-full bg-black bg-opacity-100 flex items-center justify-center z-50`}
            >
              <ErrorModal
                title="Inactive Branch"
                message={`Sorry, this branch is inactive, kindly contact your admin for assistance`}
                buttonStyle={`bg-error text-white`}
                onClose={logOutSalesPoint}
              />
            </div>
          )}

          {/* shifts on at the branch: the floating My Shift button, countdown and "sales ended" */}
          {workBranch && (
            <ShiftManagement
              style={mode === 'light' ? lightThemeStyle : darkThemeStyle}
            />
          )}

          {/* Production staff: a production station, no till. Others: the till. The position
              on the shift wins over My staffs; a change moves the person there (ShiftStation). */}
          <ShiftStation
            staff={user.role === 'seller' && !user.consoleRole}
            positionsOn={!plan.name || plan.has('staff_positions')}
            userPosition={user.position}
            renderStation={(station) =>
              station === 'production' ? (
                <ProductionStation
                  mode={mode}
                  setMode={setMode}
                  lightThemeStyle={lightThemeStyle}
                  darkThemeStyle={darkThemeStyle}
                  workBranch={workBranch}
                />
              ) : (
                <SalesPoint
                  mode={mode}
                  setMode={setMode}
                  menuItems={menuItems}
                  activeMenuItem={activeMenuItem}
                  setActiveMenuItem={setActiveMenuItem}
                  lightThemeStyle={lightThemeStyle}
                  darkThemeStyle={darkThemeStyle}
                  workBranch={workBranch}
                  workBranchKey={workBranchKey}
                  logOutSalesPoint={logOutSalesPoint}
                />
              )
            }
          />
        </div>
      </div>
    </ShiftProvider>
  );
};

export default SalesPointPage;
