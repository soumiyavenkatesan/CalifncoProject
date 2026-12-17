import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';

import { auth, db } from '../config/firebase';
import {
  DEALER_STATUS,
  TRUSTED_ADMIN_UIDS,
  USER_ROLES,
} from '../constants/roles';

const ALLOWED_REGISTRATION_ROLES = [USER_ROLES.CUSTOMER, USER_ROLES.DEALER];
export const VALID_USER_ROLES = [
  USER_ROLES.CUSTOMER,
  USER_ROLES.DEALER,
  USER_ROLES.ADMIN,
];

/**
 * Reads a user's profile document from the Cloud Firestore `users` collection.
 */
export async function fetchUserProfile(uid) {
  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data();
}

/**
 * Registers a new Customer or Dealer in Firebase Auth and saves their profile in Firestore.
 * Admin registration is blocked here and in Firestore Security Rules.
 */
export async function registerWithEmail({
  fullName,
  email,
  phone,
  password,
  role,
}) {
  if (!ALLOWED_REGISTRATION_ROLES.includes(role)) {
    throw new Error('Only Customer or Dealer accounts can be created via registration.');
  }

  const trimmedName = fullName.trim();
  const trimmedEmail = email.trim().toLowerCase();
  const trimmedPhone = phone.trim();

  const credential = await createUserWithEmailAndPassword(
    auth,
    trimmedEmail,
    password
  );

  try {
    await updateProfile(credential.user, { displayName: trimmedName });

    const profilePayload = {
      uid: credential.user.uid,
      fullName: trimmedName,
      email: credential.user.email || trimmedEmail,
      phone: trimmedPhone,
      role,
      createdAt: serverTimestamp(),
      ...(role === USER_ROLES.DEALER
        ? { dealerStatus: DEALER_STATUS.PENDING }
        : {}),
    };

    await setDoc(doc(db, 'users', credential.user.uid), profilePayload);

    const savedProfile = await fetchUserProfile(credential.user.uid);
    return {
      user: credential.user,
      profile: savedProfile || {
        ...profilePayload,
        createdAt: new Date(),
      },
    };
  } catch (firestoreError) {
    // Sign out if Firestore profile creation failed so we don't leave a broken session.
    await signOut(auth).catch(() => {});
    throw firestoreError;
  }
}

/**
 * Signs in an existing user and fetches their verified role from Cloud Firestore.
 */
export async function loginWithEmail({ email, password }) {
  const trimmedEmail = email.trim().toLowerCase();

  const credential = await signInWithEmailAndPassword(
    auth,
    trimmedEmail,
    password
  );

  try {
    const profile = await fetchUserProfile(credential.user.uid);

    if (!profile || !VALID_USER_ROLES.includes(profile.role)) {
      await signOut(auth);
      throw new Error(
        'User profile or role not found in Firestore. Please contact the Califnco administrator.'
      );
    }

    if (
      profile.role === USER_ROLES.ADMIN &&
      !TRUSTED_ADMIN_UIDS.includes(credential.user.uid)
    ) {
      await signOut(auth);
      throw new Error('This account is not authorized as a trusted Califnco Admin.');
    }

    return {
      user: credential.user,
      profile,
    };
  } catch (error) {
    await signOut(auth).catch(() => {});
    throw error;
  }
}

/**
 * Sends a Firebase password reset link to the given email address.
 */
export async function sendPasswordReset(email) {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

/**
 * Signs the current user out of Firebase Authentication.
 */
export async function logoutUser() {
  await signOut(auth);
}
