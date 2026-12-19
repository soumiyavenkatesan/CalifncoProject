const PRODUCTION_BACKEND_URL = 'https://califncoproject.onrender.com';

/**
 * Resolves the Califnco Node.js payment and notification backend URL without exposing any secrets.
 * - Uses EXPO_PUBLIC_API_BASE_URL if explicitly set.
 * - Defaults to the deployed Render production backend URL.
 */
export function getApiBaseUrl() {
  const envUrl = (process.env.EXPO_PUBLIC_API_BASE_URL || '').trim();
  if (envUrl && !envUrl.includes('REPLACE_WITH')) {
    return envUrl.replace(/\/+$/, '');
  }

  return PRODUCTION_BACKEND_URL;
}
