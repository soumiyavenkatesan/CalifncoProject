import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  getReactNativePersistence,
  initializeAuth,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Public Firebase Web App configuration for Califnco (free Spark Plan).
// Security is enforced via Firebase Authentication and Cloud Firestore Security Rules.
// Note: We intentionally do NOT call getAnalytics() because this is an Expo Go
// React Native app, not a web browser app.
const firebaseConfig = {
  apiKey: 'AIzaSyDKxao8dPwyNzlRPcMoLHjnMsxAHRyYYZ0',
  authDomain: 'califnco-ca9a4.firebaseapp.com',
  projectId: 'califnco-ca9a4',
  storageBucket: 'califnco-ca9a4.firebasestorage.app',
  messagingSenderId: '815566098671',
  appId: '1:815566098671:web:d80d61fd931926e7520b1a',
  measurementId: 'G-8RYKH6BZWP',
};

// Initialize the Firebase app only once (prevents errors during Expo Fast Refresh).
const isNewApp = getApps().length === 0;
const app = isNewApp ? initializeApp(firebaseConfig) : getApp();

// Configure Firebase Auth to persist login sessions in AsyncStorage on iOS & Android.
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (_error) {
  // If Auth was already initialized on this app instance (e.g., Fast Refresh), reuse it.
  auth = getAuth(app);
}

// Initialize Cloud Firestore database instance.
const db = getFirestore(app);

export { app, auth, db };
export default app;
