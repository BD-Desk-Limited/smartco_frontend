'use client';

/*
  Help (admins and managers, signed in): the Chatbox with the business's complaints to SmartCo.
  ?case=<id> (from the bell) opens one. Full screen, with "Go to Dashboard" (the shells leave
  /help out of their menus).
*/
import React, { Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import Chatbox from './Chatbox';
import { useAuth } from '@/contexts/authContext';
import { PageAccessRequirement } from '@/components/account/common/PageAccessRequirement';

const Help = ({ side }) => {
  const { user } = useAuth();
  const params = useSearchParams();
  const caseId = params.get('case');
  const link = useMemo(() => (caseId ? { caseId } : null), [caseId]);
  return (
    <Chatbox
      mode="user"
      user={user}
      link={link}
      dashboardHref={`/pages/account/${side}`}
    />
  );
};

const HelpPage = ({ side }) => {
  const accessCheckFailed = PageAccessRequirement(side, '');
  if (accessCheckFailed) return accessCheckFailed;
  return (
    <div className="h-full w-full overflow-y-auto bg-white">
      <Suspense fallback={<div className="p-6 text-sm">Loading…</div>}>
        <Help side={side} />
      </Suspense>
    </div>
  );
};

export default HelpPage;
