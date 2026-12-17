// User roles and dealer approval statuses supported by the Califnco application.

export const USER_ROLES = {
  CUSTOMER: 'customer',
  DEALER: 'dealer',
  ADMIN: 'admin',
};

export const DEALER_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

// Trusted Firebase Auth UID allowlist matching firestore.rules.
export const TRUSTED_ADMIN_UIDS = ['VOvH4mVRHsQbZZg9AqV9UCmf97y2'];

export function isTrustedAdmin(uid, profile) {
  return Boolean(
    uid &&
      profile?.role === USER_ROLES.ADMIN &&
      TRUSTED_ADMIN_UIDS.includes(uid)
  );
}

export const ROLE_DESCRIPTIONS = [
  {
    id: USER_ROLES.CUSTOMER,
    title: 'Customer',
    summary: 'Browse purifiers, compare filtration specs, and track orders.',
  },
  {
    id: USER_ROLES.DEALER,
    title: 'Dealer',
    summary: 'Manage regional stock, dealer pricing, and customer orders.',
  },
  {
    id: USER_ROLES.ADMIN,
    title: 'Admin',
    summary: 'Oversee catalog, verify dealers, and monitor platform analytics.',
  },
];
