// This file contains  all the possible access levels for the application.

export const allAccess = [
  {
    accessName: 'Branch_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'IT_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'Materials_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'Products_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'Tax_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'Users_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'All_Access',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'Purchases_And_Supply',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'Reports',
    accessGranted: true,
    allowedGrantOthers: true,
  },

  {
    accessName: 'Inter-Branch_Transfers',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    accessName: 'Customer_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    // the company's plan: see it, pay for it, cancel it (the super admin always can)
    accessName: 'Subscription_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    // expenses: record running costs (rent, salaries...) for the Net profit report. Managers can be
    // given it too (Users > Permissions): their own branches only.
    accessName: 'Expenses_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    // cash reconciliation: check and approve what managers declare as banked
    accessName: 'Finance_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    // shifts: My shifts (set-up, open / close, stock issues, counts) at any branch. Managers run
    // shifts at their own branches without it (managers have no access levels).
    accessName: 'Shift_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
  {
    // online store: what is listed in the customer app, and the links to each branch's store.
    // Managers see their own branches without it (managers have no access levels).
    accessName: 'Online_Store_Management',
    accessGranted: true,
    allowedGrantOthers: true,
  },
];
