/*
  Features kept for a higher subscription tier. Subscriptions are not built yet, so every one of
  them is off and nothing about them shows. This file is the list to come back to: when
  subscriptions are added, `hasFeature` should read the company's plan, and the places that call it
  switch the feature on.

  Each entry: what it is, and where the app is waiting for it.
*/
const ALL_PLAN_TYPES = ['Basic', 'Plus', 'Pro', 'Premium']; // the order of the plans, from lowest to highest

export const PLAN_FEATURES = {
  shifts: {
    label: 'Shifts',
    plan: ['Pro', 'Premium'], // the plan that has this feature
    note:
      'Sales are not tagged with a shift yet (the sales point must record one on every sale). A shift would have been created by a manager or admin for any company that has the pro plan, and turns on shift, so cashier can log into live shifts when they login. they can only login to a live shift. Manager can close a shift when he is happy to cloase it. Nothing can be done on that shift except view shift again. shift report treats each shift as a sandbox' +
      'Waiting for it: the Shift filter on the sales reports (Daily Sales first) and the whole ' +
      'Sales by Shift report (folder sales-reports/sales-by-shift, tab not built).',
  },
};

export const hasFeature = (feature, company) => {
  const featurePlans = PLAN_FEATURES[feature]?.plan || [];
  return featurePlans.includes(company.plan);
};
