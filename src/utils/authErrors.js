// Translates Firebase Auth and Firestore error codes into clear messages for users.

const FIREBASE_ERROR_MESSAGES = {
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-disabled': 'This account has been disabled. Please contact Califnco support.',
  'auth/user-not-found': 'No account found with this email address.',
  'auth/wrong-password': 'Incorrect password. Please try again.',
  'auth/invalid-credential': 'Invalid email or password. Please check your details and try again.',
  'auth/email-already-in-use': 'An account with this email already exists. Please sign in instead.',
  'auth/weak-password': 'Password is too weak. Please choose at least 6 characters.',
  'auth/too-many-requests': 'Too many failed attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Network error. Please check your internet connection and try again.',
  'auth/configuration-not-found':
    'Email/Password sign-in is not enabled yet in Firebase Console (Authentication → Sign-in method).',
  'permission-denied':
    'Firestore permission denied. Make sure you published the Firestore Security Rules in Firebase Console.',
};

export function getFriendlyAuthError(error) {
  if (!error) {
    return 'Something went wrong. Please try again.';
  }

  if (error.code && FIREBASE_ERROR_MESSAGES[error.code]) {
    return FIREBASE_ERROR_MESSAGES[error.code];
  }

  if (typeof error.message === 'string' && error.message.trim().length > 0) {
    return error.message;
  }

  return 'An unexpected error occurred. Please try again.';
}
