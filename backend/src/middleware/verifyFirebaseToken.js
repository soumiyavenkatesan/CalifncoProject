const { getAdminAuth } = require('../config/firebaseAdmin');

/**
 * Verifies the Firebase Auth ID token sent in `Authorization: Bearer <token>`.
 * Rejects unauthenticated requests before any payment logic runs.
 */
async function verifyFirebaseToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);

  if (!match || !match[1]) {
    return res.status(401).json({
      error: 'Authentication required. Missing Bearer token.',
    });
  }

  try {
    const decoded = await getAdminAuth().verifyIdToken(match[1].trim());
    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
    };
    return next();
  } catch (_error) {
    return res.status(401).json({
      error: 'Invalid or expired Firebase authentication token.',
    });
  }
}

module.exports = verifyFirebaseToken;
