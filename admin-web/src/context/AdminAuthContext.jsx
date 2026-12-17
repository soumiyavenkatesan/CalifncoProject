import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
} from 'firebase/firestore';

import { auth, db } from '../config/firebase';

const AdminAuthContext = createContext(null);

function parseFrontendGateUids() {
  const raw = String(import.meta.env.VITE_ADMIN_UIDS || '').trim();
  if (!raw || raw.includes('REPLACE_WITH')) {
    return [];
  }
  return raw
    .split(',')
    .map((uid) => uid.trim())
    .filter(Boolean);
}

/**
 * Verifies real server-side Firestore admin authorization by executing permitted
 * admin-only collection reads enforced by firestore.rules (not a client-side role field).
 * Also checks VITE_ADMIN_UIDS as an additional frontend access gate when configured.
 */
async function verifyFirestoreAdminAccess(firebaseUser) {
  const gateUids = parseFrontendGateUids();
  if (gateUids.length > 0 && !gateUids.includes(firebaseUser.uid)) {
    throw new Error('This account is not in the authorized Admin UID gate.');
  }

  // Real Firestore Security Rule enforcement check:
  // Non-admin customers and dealers are denied unrestricted list queries on users, orders, and serviceBookings.
  await Promise.all([
    getDocs(query(collection(db, 'users'), limit(1))),
    getDocs(query(collection(db, 'orders'), limit(1))),
    getDocs(query(collection(db, 'serviceBookings'), limit(1))),
  ]);

  // Read profile only for display name/email after authorization succeeds.
  const profileSnap = await getDoc(doc(db, 'users', firebaseUser.uid)).catch(
    () => null
  );
  return profileSnap?.exists() ? profileSnap.data() : { email: firebaseUser.email };
}

function getFriendlyAdminAuthError(error) {
  const code = error?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Invalid email or password.';
  }
  if (code === 'auth/user-not-found') {
    return 'No Firebase user found for this email.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed login attempts. Please wait and try again.';
  }
  if (code === 'permission-denied') {
    return 'Access denied by Firestore Security Rules. This account is not an authorized Califnco Admin.';
  }
  return error?.message || 'Admin authentication failed.';
}

export function AdminAuthProvider({ children }) {
  const [adminUser, setAdminUser] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState('');

  const manualLoginRef = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (manualLoginRef.current) {
        return;
      }

      if (!firebaseUser) {
        setAdminUser(null);
        setAdminProfile(null);
        setInitializing(false);
        return;
      }

      try {
        const profile = await verifyFirestoreAdminAccess(firebaseUser);
        setAdminUser(firebaseUser);
        setAdminProfile(profile);
        setAuthError('');
      } catch (error) {
        await signOut(auth).catch(() => {});
        setAdminUser(null);
        setAdminProfile(null);
        setAuthError(getFriendlyAdminAuthError(error));
      } finally {
        setInitializing(false);
      }
    });

    return unsubscribe;
  }, []);

  const login = async (email, password) => {
    setAuthError('');
    manualLoginRef.current = true;

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );
      const profile = await verifyFirestoreAdminAccess(credential.user);
      setAdminUser(credential.user);
      setAdminProfile(profile);
      return credential.user;
    } catch (error) {
      await signOut(auth).catch(() => {});
      const message = getFriendlyAdminAuthError(error);
      setAuthError(message);
      throw new Error(message);
    } finally {
      manualLoginRef.current = false;
    }
  };

  const logout = async () => {
    setAuthError('');
    await signOut(auth);
    setAdminUser(null);
    setAdminProfile(null);
  };

  return (
    <AdminAuthContext.Provider
      value={{
        adminUser,
        adminProfile,
        initializing,
        authError,
        login,
        logout,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider.');
  }
  return ctx;
}
