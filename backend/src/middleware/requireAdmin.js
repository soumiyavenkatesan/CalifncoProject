const { getTrustedAdminUids } = require('../config/env');

/**
 * Enforces server-side Admin UID allowlist authorization on top of verifyFirebaseToken.
 * Never trusts client-submitted role fields.
 */
function requireAdmin(getAdminUids = getTrustedAdminUids) {
  return function adminGuard(req, res, next) {
    const uid = req.user?.uid;
    if (!uid) {
      return res.status(401).json({
        error: 'Authentication required before admin authorization.',
      });
    }

    const allowedUids = getAdminUids();
    if (!Array.isArray(allowedUids) || !allowedUids.includes(uid)) {
      return res.status(403).json({
        error: 'Forbidden: Admin authorization is required for this action.',
      });
    }

    return next();
  };
}

module.exports = requireAdmin;
