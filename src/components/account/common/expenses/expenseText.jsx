// words shared by the Expenses page and its form

export const REPEATS = [
  { key: 'once', label: 'Only once' },
  { key: 'weekly', label: 'Every week' },
  { key: 'monthly', label: 'Every month' },
  { key: 'quarterly', label: 'Every 3 months' },
  { key: 'yearly', label: 'Every year' },
];
export const repeatLabel = (key) =>
  REPEATS.find((r) => r.key === key)?.label || key;

export const SPLITS = [
  {
    key: 'even',
    label: 'Evenly',
    note: 'Every branch carries the same share.',
  },
  {
    key: 'sales',
    label: 'By sales',
    note: 'A branch that sells more carries more. Worked out for the period you look at in the report.',
  },
  {
    key: 'custom',
    label: 'My own percentages',
    note: 'You choose each branch’s share. They must add up to 100%.',
  },
];
export const splitLabel = (split) =>
  ({ even: 'shared evenly', sales: 'shared by sales', custom: 'own shares' })[
    split?.method
  ] || 'shared evenly';

export const GROUP_LABELS = {
  running: 'Indirect costs',
  interest: 'Loan interest',
  tax: 'Income tax',
  equipment: 'Equipment',
};

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const formatDay = (key) =>
  key
    ? new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';
