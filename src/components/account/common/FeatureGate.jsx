'use client';
import React from 'react';
import { usePlan } from '@/utilities/planFeatures';
import UpgradeHint from './UpgradeHint';

/*
  A whole page (or section) that needs a plan feature: shows it when the company's plan has the
  feature, otherwise what the feature is and which plan has it (UpgradeHint). While the plan is
  loading (or offline at the sales point) the page shows: the server refuses what the plan lacks
  anyway (configs/FEATURE_ROUTES.js on the backend).
    <FeatureGate feature="transfers"><InterBranchTransferPage /></FeatureGate>
  inline: for a section inside a page (no full-height frame).
*/
const FeatureGate = ({ feature, inline = false, children }) => {
  const plan = usePlan();
  if (!plan.name || plan.has(feature)) return children;
  return inline ? (
    <UpgradeHint feature={feature} />
  ) : (
    <div className="h-full w-full bg-background-1 p-3 md:p-8 flex items-start justify-center">
      <div className="w-full max-w-2xl">
        <UpgradeHint feature={feature} />
      </div>
    </div>
  );
};

export default FeatureGate;
