import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';

import { getApiBaseUrl } from '../config/api';
import { auth, db } from '../config/firebase';
import { USER_ROLES } from '../constants/roles';

export const CALIFNCO_NOTIFICATION_CHANNEL_ID = 'califnco-updates';
const CURRENT_TOKEN_STORAGE_KEY = '@califnco_current_push_token';
const MAX_DEVICES_PER_USER = 5;
const EXPO_PUSH_TOKEN_REGEX =
  /^Expo(nent)?PushToken\[[A-Za-z0-9._~+/=-]{6,130}\]$/;
const ALLOWED_PUSH_ROLES = [USER_ROLES.CUSTOMER, USER_ROLES.DEALER];

let handlerConfigured = false;
let inMemoryDeviceToken = null;

function resolvePlatformLabel() {
  if (Platform.OS === 'ios' || Platform.OS === 'android') {
    return Platform.OS;
  }
  return 'unknown';
}

export function isValidExpoPushToken(token) {
  return (
    typeof token === 'string' &&
    token.length >= 20 &&
    token.length <= 160 &&
    EXPO_PUSH_TOKEN_REGEX.test(token)
  );
}

/**
 * Configures foreground presentation behavior once without overriding unrelated handlers.
 */
export function configureNotificationPresentation() {
  if (handlerConfigured || Platform.OS === 'web') {
    return;
  }
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Ensures the Android notification channel exists for Califnco status alerts.
 */
export async function ensureAndroidNotificationChannel() {
  if (Platform.OS !== 'android') {
    return;
  }

  await Notifications.setNotificationChannelAsync(
    CALIFNCO_NOTIFICATION_CHANNEL_ID,
    {
      name: 'Califnco Order & Service Updates',
      description:
        'Real-time updates for order status, purifier services, and dealer approvals.',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0284C7',
    }
  );
}

export function getEasProjectId() {
  return (
    Constants.easConfig?.projectId ||
    Constants.expoConfig?.extra?.eas?.projectId ||
    ''
  );
}

async function persistCurrentDeviceTokenLocally(token) {
  inMemoryDeviceToken = token;
  await AsyncStorage.setItem(CURRENT_TOKEN_STORAGE_KEY, token).catch(() => {});
}

async function clearCurrentDeviceTokenLocally() {
  inMemoryDeviceToken = null;
  await AsyncStorage.removeItem(CURRENT_TOKEN_STORAGE_KEY).catch(() => {});
}

async function saveTokenToUserDocument({ uid, role, token }) {
  const tokenRef = doc(db, 'pushTokens', uid);
  const platform = resolvePlatformLabel();

  await runTransaction(db, async (transaction) => {
    const existingSnap = await transaction.get(tokenRef);
    const existingData = existingSnap.exists() ? existingSnap.data() || {} : {};
    const existingTokens = Array.isArray(existingData.tokens)
      ? existingData.tokens.filter(isValidExpoPushToken)
      : [];

    const deduped = existingTokens.filter((item) => item !== token);
    const nextTokens = [...deduped, token].slice(-MAX_DEVICES_PER_USER);

    if (!existingSnap.exists()) {
      transaction.set(tokenRef, {
        uid,
        role,
        tokens: nextTokens,
        platform,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    transaction.update(tokenRef, {
      uid,
      role: existingData.role || role,
      tokens: nextTokens,
      platform,
      updatedAt: serverTimestamp(),
    });
  });

  await persistCurrentDeviceTokenLocally(token);
}

/**
 * Registers the current Customer or Dealer device for Expo push notifications and saves
 * the token inside `pushTokens/{uid}` without ever logging or returning the raw token.
 */
export async function registerDeviceForPushNotifications({
  uid,
  role,
  promptIfNeeded = true,
}) {
  if (!uid || !ALLOWED_PUSH_ROLES.includes(role)) {
    return {
      status: 'skipped',
      permissionStatus: 'undetermined',
      canAskAgain: false,
      message: '',
    };
  }

  configureNotificationPresentation();

  if (Platform.OS === 'web') {
    return {
      status: 'unsupported_device',
      permissionStatus: 'undetermined',
      canAskAgain: false,
      message:
        'Push alerts are available on physical iOS and Android devices.',
    };
  }

  try {
    await ensureAndroidNotificationChannel();
  } catch (_channelError) {
    // Channel creation failure is non-fatal; continue permission inspection.
  }

  if (!Device.isDevice) {
    return {
      status: 'unsupported_device',
      permissionStatus: 'undetermined',
      canAskAgain: false,
      message:
        'Push alerts require a physical iPhone or Android device (simulators cannot receive remote notifications).',
    };
  }

  try {
    const existingPerm = await Notifications.getPermissionsAsync();
    let finalPerm = existingPerm;

    if (
      existingPerm.status !== 'granted' &&
      promptIfNeeded &&
      existingPerm.canAskAgain !== false
    ) {
      finalPerm = await Notifications.requestPermissionsAsync();
    }

    if (finalPerm.status !== 'granted') {
      const canAskAgain = Boolean(finalPerm.canAskAgain);
      return {
        status: 'denied',
        permissionStatus: finalPerm.status || 'denied',
        canAskAgain,
        message: canAskAgain
          ? 'Notifications are turned off. Enable alerts to get real-time order, service, and account updates.'
          : 'Notifications are blocked in device settings. Open Settings to allow Califnco alerts.',
      };
    }

    const projectId = getEasProjectId();
    if (!projectId) {
      return {
        status: 'missing_project_id',
        permissionStatus: 'granted',
        canAskAgain: true,
        message:
          'Notification permission is granted, but an Expo EAS projectId in app.json (`npx eas init`) is required before remote push tokens can be issued.',
      };
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({
      projectId,
    });
    const expoPushToken = tokenResponse?.data;

    if (!isValidExpoPushToken(expoPushToken)) {
      return {
        status: 'error',
        permissionStatus: 'granted',
        canAskAgain: true,
        message:
          'Received an unexpected push token format. Please retry later.',
      };
    }

    await saveTokenToUserDocument({ uid, role, token: expoPushToken });

    return {
      status: 'enabled',
      permissionStatus: 'granted',
      canAskAgain: true,
      message:
        role === USER_ROLES.DEALER
          ? 'Active for dealer approval status & wholesale order updates.'
          : 'Active for order status & purifier service updates.',
    };
  } catch (error) {
    const rawMsg = String(error?.message || '');
    if (
      Platform.OS === 'android' &&
      rawMsg.toLowerCase().includes('expo go')
    ) {
      return {
        status: 'unsupported_device',
        permissionStatus: 'granted',
        canAskAgain: false,
        message:
          'Remote Android push alerts require an EAS Development Build rather than Expo Go.',
      };
    }

    return {
      status: 'error',
      permissionStatus: 'undetermined',
      canAskAgain: true,
      message:
        'Could not register this device for push alerts right now. You can retry anytime.',
    };
  }
}

/**
 * Removes ONLY the current device's token from `pushTokens/{uid}` on logout,
 * preserving push tokens registered on the user's other devices.
 */
export async function unregisterCurrentDevicePushToken(uid) {
  let tokenToRemove = inMemoryDeviceToken;

  try {
    if (!tokenToRemove) {
      tokenToRemove = await AsyncStorage.getItem(CURRENT_TOKEN_STORAGE_KEY);
    }

    if (!uid || !isValidExpoPushToken(tokenToRemove)) {
      return;
    }

    const tokenRef = doc(db, 'pushTokens', uid);
    const platform = resolvePlatformLabel();

    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(tokenRef);
      if (!snap.exists()) {
        return;
      }

      const data = snap.data() || {};
      const existingTokens = Array.isArray(data.tokens) ? data.tokens : [];
      if (!existingTokens.includes(tokenToRemove)) {
        return;
      }

      const remainingTokens = existingTokens.filter(
        (item) => item !== tokenToRemove
      );

      transaction.update(tokenRef, {
        uid,
        role: data.role,
        tokens: remainingTokens,
        platform,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (_error) {
    // Non-blocking cleanup so logout always completes reliably.
  } finally {
    await clearCurrentDeviceTokenLocally();
  }
}

/**
 * Triggers a server-verified push notification via the trusted Express backend.
 * Always non-blocking: failures never interrupt Admin Firestore updates or expose tokens.
 */
export async function triggerAdminNotification(endpoint, payload) {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    return { sent: false, skipped: true };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const idToken = await currentUser.getIdToken();
    const baseUrl = getApiBaseUrl();
    const response = await fetch(`${baseUrl}${endpoint}`, {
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
