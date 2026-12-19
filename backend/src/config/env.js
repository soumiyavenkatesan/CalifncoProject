const fs = require('fs');
const path = require('path');

/**
 * Validates Razorpay Test-Mode configuration.
 * Blocks accidental live keys (rzp_live_...) or missing/placeholder credentials.
 */
function validateRazorpayTestConfig(env = process.env) {
  const keyId = (env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || keyId.includes('REPLACE_WITH_YOUR')) {
    throw new Error(
      'RAZORPAY_KEY_ID is missing or still set to the placeholder in backend/.env.'
    );
  }

  if (!keyId.startsWith('rzp_test_')) {
    throw new Error(
      'Security check failed: Only Razorpay Test Mode keys (starting with "rzp_test_") are allowed.'
    );
  }

  if (!keySecret || keySecret.includes('REPLACE_WITH_YOUR')) {
    throw new Error(
      'RAZORPAY_KEY_SECRET is missing or still set to the placeholder in backend/.env.'
    );
  }

  return { keyId, keySecret };
}

/**
 * Loads Firebase Service Account credentials from disk or JSON env var.
 */
function loadFirebaseServiceAccount(env = process.env, backendRoot = path.resolve(__dirname, '../..')) {
  const inlineJson = (env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (inlineJson) {
    const parsed = JSON.parse(inlineJson);
    if (!parsed.project_id || !parsed.private_key || !parsed.client_email) {
      throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing required service account fields.');
    }
    return parsed;
  }

  const relPath = (env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json').trim();
  const resolvedPath = path.isAbsolute(relPath)
    ? relPath
    : path.resolve(backendRoot, relPath);

  if (!fs.existsSync(resolvedPath)) {
    throw new Error(
      `Firebase service account file not found at "${resolvedPath}". Download it from Firebase Console -> Project Settings -> Service accounts.`
    );
  }

  const raw = fs.readFileSync(resolvedPath, 'utf8');
  const parsed = JSON.parse(raw);

  if (!parsed.project_id || !parsed.private_key || !parsed.client_email) {
    throw new Error('The Firebase service account JSON file is invalid.');
  }

  const expectedProjectId = (env.FIREBASE_PROJECT_ID || '').trim();
  if (expectedProjectId && parsed.project_id !== expectedProjectId) {
    throw new Error(
      `Firebase service account project_id "${parsed.project_id}" does not match FIREBASE_PROJECT_ID "${expectedProjectId}".`
    );
  }

  return parsed;
}

const DEFAULT_ADMIN_UIDS = ['VOvH4mVRHsQbZZg9AqV9UCmf97y2'];

/**
 * Returns the trusted Firebase Auth UID allowlist for admin-only backend routes.
 */
function getTrustedAdminUids(env = process.env) {
  const raw = (env.ADMIN_UIDS || '').trim();
  if (!raw) {
    return [...DEFAULT_ADMIN_UIDS];
  }
  const parsed = raw
    .split(',')
    .map((uid) => uid.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : [...DEFAULT_ADMIN_UIDS];
}

module.exports = {
  validateRazorpayTestConfig,
  loadFirebaseServiceAccount,
  getTrustedAdminUids,
};
