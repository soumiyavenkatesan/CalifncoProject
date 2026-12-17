import Constants from 'expo-constants';

const DEFAULT_BACKEND_PORT = 5000;

/**
 * Resolves the Califnco Node.js payment backend URL without exposing any secrets.
 * - Uses EXPO_PUBLIC_API_BASE_URL if explicitly set.
 * - Otherwise uses the same LAN IP as the running Expo Go Metro bundler on port 5000.
 */
export function getApiBaseUrl() {
  const envUrl = (process.env.EXPO_PUBLIC_API_BASE_URL || '').trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  const hostUri =
    Constants.expoConfig?.hostUri ||
    Constants.manifest2?.extra?.expoGo?.debuggerHost ||
    Constants.manifest?.debuggerHost ||
    '';

  if (hostUri) {
    const hostname = hostUri.split(':')[0];
    if (hostname && hostname !== 'localhost' && hostname !== '127.0.0.1') {
      return `http://${hostname}:${DEFAULT_BACKEND_PORT}`;
    }
  }

  // Fallback LAN IP of the development machine when hostUri is unavailable.
  return `http://192.168.1.44:${DEFAULT_BACKEND_PORT}`;
}
