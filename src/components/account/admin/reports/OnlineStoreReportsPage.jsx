'use client';
import React, { Suspense } from 'react';
import { FaGlobe } from 'react-icons/fa';
import { PageAccessRequirement } from '../../common/PageAccessRequirement';
import Spinner from '../../common/Spinner';
import Reports from './components/commons/Reports';
import { ONLINE_STORE_REPORT_NAVS_MAP } from './components/online-store-reports/ONLINE_STORE_REPORT_NAVS';

// Reports > Online Store Reports (admins with Reports access; managers: their branches, in their frame)
const OnlineStoreReportsPage = ({ side = 'admin' }) => {
  const accessCheckFailed = PageAccessRequirement(
    side === 'manager' ? 'manager' : 'admin',
    side === 'manager' ? '' : 'Reports'
  );
  if (accessCheckFailed) return accessCheckFailed;

  const reports = (
    <Suspense fallback={<Spinner />}>
      <Reports
        side={side}
        pageDescription=""
        navs={ONLINE_STORE_REPORT_NAVS_MAP}
        submenu="online-store-reports"
        Icon={FaGlobe}
        groupLabel="Online store reports"
      />
    </Suspense>
  );

  return side === 'manager' ? (
    reports
  ) : (
    <div className="flex flex-row gap-0 bg-background-1 h-full">
      <div className="w-full h-full overflow-y-auto">{reports}</div>
    </div>
  );
};

export default OnlineStoreReportsPage;
