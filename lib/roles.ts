// Roles: ADMIN (the single owner account — settings, money, accounts), STAFF (day-to-day catalog,
// photos, orders and appointments), SHIPPER (fulfilment), CUSTOMER.
export const isAdmin = (role?: string | null) => role === 'ADMIN';

// Anyone allowed in the back office for catalog, orders and appointments work
export const isBackOffice = (role?: string | null) => role === 'ADMIN' || role === 'STAFF';

export const STAFF_ALLOWED_ADMIN_PATHS = [
  '/admin/products',
  '/admin/categories',
  '/admin/item-types',
  '/admin/orders',
  '/admin/appointments',
  '/admin/notifications',
];
