'use client';
import React from 'react';
import Link from 'next/link';
import { FaLock } from 'react-icons/fa';
import { usePlan, SUBSCRIPTION_PATH } from '@/utilities/planFeatures';

/*
  Shown where a feature would be when the company's plan does not include it: what the feature
  does and the lowest plan that has it (both from the server, see usePlan().describe).
    {plan.has('shifts') ? <ShiftReport /> : <UpgradeHint feature="shifts" />}
  Renders nothing when the plan already has the feature (or the plan is still loading).
  compact: one line, for tight spots (a filter bar, a menu).
*/
const UpgradeHint = ({ feature, compact = false }) => {
  const plan = usePlan();
  const info = plan.describe(feature);
  if (!plan.name || !info) return null;

  const action = plan.access.manage ? (
    <Link
      href={`${SUBSCRIPTION_PATH}?plan=${encodeURIComponent(info.plan)}`}
      className="inline-flex items-center px-4 py-2 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-green-shadow1"
    >
      See the {info.plan} plan
    </Link>
  ) : (
    <p className="text-xs text-text-gray">
      Ask your super admin, or an admin who manages the subscription, to
      upgrade.
    </p>
  );

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-text-gray">
        <FaLock aria-hidden className="text-[10px]" />
        {info.label}: on {info.plan} and above
      </span>
    );
  }

  return (
    <div className="bg-white rounded-xl py-12 px-6 flex flex-col items-center gap-3 text-center">
      <span className="w-12 h-12 rounded-full bg-green-shadow7 text-brand-green flex items-center justify-center">
        <FaLock aria-hidden />
      </span>
      <h2 className="text-base font-semibold text-text-black">
        {info.label} comes with the {info.plan} plan and above
      </h2>
      {info.description && (
        <p className="text-sm text-text-gray max-w-md">{info.description}</p>
      )}
      <p className="text-xs text-text-gray">
        You are on {plan.active ? `the ${plan.name} plan` : 'no plan'}.
      </p>
      {action}
    </div>
  );
};

export default UpgradeHint;
