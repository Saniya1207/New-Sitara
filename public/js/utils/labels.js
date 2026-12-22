/**
 * Centralized UI labels (English v1; structured so Hindi can be added later).
 */

export const LABELS = {
  appName: 'New Sitara',
  appFullName: 'New Sitara Restaurant & Caterers',
  nav: {
    dashboard: 'Dashboard',
    addExpenses: 'Add Expenses',
    addSales: 'Add Sales',
    dayDetail: 'Day Detail',
    monthReport: 'Month Report',
    yearView: 'Year View',
    suppliers: 'Suppliers',
    customers: 'Customers',
    partyLedger: 'Party Ledger',
    staff: 'Staff & Salary',
    fixedCosts: 'Fixed Costs',
    items: 'Items & Categories',
    menu: 'Menu Manager',
    qr: 'Table QRs',
    settings: 'Settings',
    logout: 'Logout',
  },
  ledger: {
    customerCredit: 'Credit given',
    customerPayment: 'Payment received',
    supplierUdhaar: 'Bought on udhaar',
    supplierPayment: 'Payment made',
  },
  status: {
    PAID: 'Paid',
    UNPAID: 'Udhaar',
    PARTIAL: 'Partly paid',
    PENDING: 'Pending',
    ACTIVE: 'Active',
    INACTIVE: 'Inactive',
  },
  sync: {
    online: 'Online',
    offline: 'Offline',
    waiting: (n) => `${n} ${n === 1 ? 'entry' : 'entries'} waiting to sync`,
  },
  empty: {
    default: 'No entries yet',
  },
};
