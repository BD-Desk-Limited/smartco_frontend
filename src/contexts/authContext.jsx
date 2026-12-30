'use client';
import React, { useEffect, useState, createContext, useContext } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { jwtDecode } from 'jwt-decode';
import { getUserService } from '@/services/authServices';
import { logoutService } from '@/services/sessionServices';
import {
  rememberReceiptNotes,
  withSavedReceiptNotes,
} from '@/utilities/receiptNotes';

// Create a context for authentication
const AuthContext = createContext(null);

// pages open without signing in: sign-in, the splash pages, and the kitchen screen (/screen: a
// device signed in with a screen code, not a person: components/screen/KitchenScreen.jsx)
const isOpenPath = (pathname) =>
  pathname.startsWith('/pages/auth') ||
  pathname.startsWith('/pages/splash') ||
  pathname === '/screen' ||
  pathname.startsWith('/screen/');

export const AuthProvider = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isCurrent = true;

    const syncAuthState = async () => {
      const token = sessionStorage.getItem('token');
      console.log(token);

      if (token !== null) {
        try {
          const decodedToken = jwtDecode(token);

          const currentTime = Date.now() / 1000;

          if (decodedToken.exp < currentTime) {
            sessionStorage.removeItem('token');

            if (!isCurrent) return;
            setIsAuthenticated(false);
            setUser(null);
            setIsLoading(false);
            router.push('/pages/splash/splash3');
            return;
          }

          const isSalesPointRoute =
            pathname?.startsWith('/pages/account/sales-point') ||
            pathname?.startsWith('/pages/auth/login/sales-point');
          const isOfflineMode =
            !navigator.onLine || localStorage.getItem('userMode') === 'offline';

          if (!isCurrent) return;

          setIsAuthenticated(true);

          if (isOfflineMode && isSalesPointRoute) {
            localStorage.setItem('userMode', 'offline');
            setUser(withSavedReceiptNotes(decodedToken));
            setIsLoading(false);
            return;
          }

          const userData = await getUserService(token);

          if (!isCurrent) return;

          if (userData?.data) {
            rememberReceiptNotes(userData.data);
            setUser(userData.data);
            setIsLoading(false);
            return;
          }

          const hasRecoverableFetchError =
            !navigator.onLine ||
            userData?.error === 'error getting user details, please try again';

          if (isSalesPointRoute && hasRecoverableFetchError) {
            localStorage.setItem('userMode', 'offline');
            setUser(withSavedReceiptNotes(decodedToken));
            setIsLoading(false);
            return;
          }

          sessionStorage.removeItem('token');
          setIsAuthenticated(false);
          setUser(null);
          setIsLoading(false);
          router.push('/pages/splash/splash3');
          return;
        } catch (error) {
          if (!isCurrent) return;

          console.error('Auth token decode/rehydration failed:', error);

          sessionStorage.removeItem('token');
          setIsAuthenticated(false);
          setUser(null);
          setIsLoading(false);
          router.push('/pages/splash/splash3');
          return;
        }
      }

      if (!isCurrent) return;

      setIsAuthenticated(false);
      setUser(null);
      setIsLoading(false);

      if (pathname && !isOpenPath(pathname)) {
        router.push('/pages/splash/splash3');
      }
    };

    syncAuthState();

    return () => {
      isCurrent = false;
    };
  }, [router, pathname]);

  // End the session on the server too, so it shows as signed out on the sessions screen.
  // Fire and forget: the token is read synchronously before it is removed below.
  const endServerSession = () => {
    if (sessionStorage.getItem('token')) logoutService();
  };

  const logOut = () => {
    endServerSession();
    sessionStorage.removeItem('token');
    localStorage.removeItem('userMode');
    setIsAuthenticated(false);
    setUser(null);
    router.push('/pages/splash/splash3');
  };

  const logOutSalesPoint = () => {
    const workBranchKey = `workBranch_${user?._id}`;

    // No endServerSession() here: the sales point keeps an encrypted copy of this token for
    // offline login. Ending the session would make that copy fail to sync sales once the
    // device is back online. The session simply expires with the token (24h).
    sessionStorage.removeItem('token');
    localStorage.removeItem('userMode');
    setIsAuthenticated(false);
    setUser(null);
    localStorage.removeItem(workBranchKey);
    router.push('/pages/auth/login/sales-point');
  };

  if (!isAuthenticated && pathname && !isOpenPath(pathname)) {
    return <div>Loading...</div>;
  }

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        setUser,
        logOut,
        logOutSalesPoint,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to use the AuthContext
export const useAuth = () => {
  return useContext(AuthContext);
};
