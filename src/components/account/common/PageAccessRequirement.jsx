import React from 'react';
import Button from './Button';
import { useAuth } from '@/contexts/authContext';

export const PageAccessRequirement = (requiredRole, requiredAccess) => {
  const { user, isAuthenticated } = useAuth();

  // If the user is not authenticated, redirect to the login page
  if (!isAuthenticated) {
    window.location.href = '/pages/splash/splash3';
    return null; // Prevent rendering the rest of the component
  }

  // Check if the user meets the conditions to access the page
  const allActiveUserAccess =
    (user?.accessLevel?.length > 0 &&
      user?.accessLevel?.filter((access) => access.accessGranted === true)) ||
    [];

  // No access level named (e.g. PageAccessRequirement('manager', '')): the role alone is enough.
  // Managers have no access levels, so they would otherwise never pass.
  const conditionsToShowPage =
    user?.role === requiredRole &&
    (!requiredAccess ||
      user?.superAdmin ||
      (user?.accessLevel
        ?.map((access) => access.accessName)
        .includes('All_Access') &&
        user?.accessLevel?.find((access) => access.accessName === 'All_Access')
          .accessGranted) ||
      (allActiveUserAccess
        .map((access) => access.accessName)
        .includes(requiredAccess) &&
        allActiveUserAccess.find(
          (access) => access.accessName === requiredAccess
        ).accessGranted));

  // If access is denied, show the "No Permission" page
  if (user && !conditionsToShowPage) {
    return <PageAccessDenied />;
  }

  // If all conditions are met, allow the page to render
  return null;
};

const PageAccessDenied = () => {
  const { user } = useAuth();

  const whereToRedirect = () => {
    if (user?.role === 'admin') {
      return '/pages/account/admin';
    } else if (user?.role === 'manager') {
      return '/pages/account/manager';
    } else if (user?.role === 'seller') {
      return '/pages/account/sales-point';
    }
    return '/pages/splash/splash3';
  };

  return (
    <div className="flex flex-col items-center justify-center w-full min-h-full py-10 px-4 bg-background-1 gap-5">
      <h1 className="text-l font-bold text-center text-error">
        You do not have permission to view this part of the business!!!
        <p className="text-amber-500">
          Please contact your administrator to request access.
        </p>
      </h1>
      <Button
        text={'Back'}
        onClick={() => (window.location.href = whereToRedirect())}
      />
    </div>
  );
};
