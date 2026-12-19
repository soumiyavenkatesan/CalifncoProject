const PRODUCTION_BACKEND_URL = 'https://califncoproject.onrender.com';

/**
 * Resolves the Express backend base URL for Admin Web push-notification triggers.
 * - Uses VITE_API_BASE_URL when explicitly set.
 * - Defaults to the deployed Render production backend URL.
 */
export function resolveAdminBackendBaseUrl(
  env = typeof import.meta !== 'undefined' ? import.meta.env : undefined
) {
  const configured = String(env?.VITE_API_BASE_URL || '').trim();
  if (configured && !configured.includes('REPLACE_WITH')) {
    return configured.replace(/\/+$/, '');
  }

  return PRODUCTION_BACKEND_URL;
}

/**
 * Non-blocking push notification trigger for Admin Web status changes.
 * Reads no secrets, sends only the resource ID + Admin Firebase ID token,
 * and never throws so Firestore updates are never interrupted.
 */
export async function notifyBackendStatusChange({
  endpoint,
  payload,
  currentUser,
  baseUrl,
  fetchImpl = typeof fetch === 'function' ? fetch : null,
  timeoutMs = 6000,
}) {
  if (!baseUrl || !currentUser || typeof currentUser.getIdToken !== 'function') {
    return { sent: false, skipped: true };
  }

  if (typeof fetchImpl !== 'function') {
    return { sent: false, skipped: true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const idToken = await currentUser.getIdToken();
    const response = await fetchImpl(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload || {}),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    return response.ok
      ? { ...data }
      : { sent: false, statusCode: response.status };
  } catch (_error) {
    return { sent: false };
  } finally {
    clearTimeout(timer);
  }
}
