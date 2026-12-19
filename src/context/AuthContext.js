import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';

import { auth } from '../config/firebase';
import {
  isTrustedAdmin,
  TRUSTED_ADMIN_UIDS,
  USER_ROLES,
} from '../constants/roles';
import {
  fetchUserProfile,
  loginWithEmail,
  logoutUser,
  registerWithEmail,
  sendPasswordReset,
  VALID_USER_ROLES,
} from '../services/authService';
import {
  configureNotificationPresentation,
  registerDeviceForPushNotifications,
  unregisterCurrentDevicePushToken,
} from '../services/notificationService';
import { getFriendlyAuthError } from '../utils/authErrors';

const AuthContext = createContext(null);

const IDLE_NOTIFICATION_STATE = {
  status: 'idle',
  permissionStatus: 'undetermined',
  canAskAgain: false,
  message: '',
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState('');
  const [notificationState, setNotificationState] = useState(
    IDLE_NOTIFICATION_STATE
  );

  // Prevents onAuthStateChanged from racing with setDoc during registration or login.
  const isManualAuthActionRef = useRef(false);

  useEffect(() => {
    configureNotificationPresentation();
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (isManualAuthActionRef.current) {
        return;
      }

      if (!firebaseUser) {
        setUser(null);
        setUserProfile(null);
        setInitializing(false);
        return;
      }

      try {
        const profile = await fetchUserProfile(firebaseUser.uid);

        if (
          !profile ||
          !VALID_USER_ROLES.includes(profile.role) ||
          (profile.role === USER_ROLES.ADMIN &&
            !TRUSTED_ADMIN_UIDS.includes(firebaseUser.uid))
        ) {
          await logoutUser();
          setUser(null);
          setUserProfile(null);
          setAuthError('Your account profile could not be verified. Please sign in again.');
        } else {
          setUser(firebaseUser);
          setUserProfile(profile);
          setAuthError('');
        }
      } catch (error) {
        setAuthError(getFriendlyAuthError(error));
        setUser(null);
        setUserProfile(null);
      } finally {
        setInitializing(false);
      }
    });

    return unsubscribe;
  }, []);

  const syncPushRegistration = useCallback(
    async ({ targetUser, targetProfile, promptIfNeeded = true }) => {
      const uid = targetUser?.uid;
      const role = targetProfile?.role;

      if (
        !uid ||
        !role ||
        isTrustedAdmin(uid, targetProfile) ||
        (role !== USER_ROLES.CUSTOMER && role !== USER_ROLES.DEALER)
      ) {
        setNotificationState({
          status: 'skipped',
          permissionStatus: 'undetermined',
          canAskAgain: false,
          message: '',
        });
        return null;
      }

      setNotificationState((prev) => ({
        ...prev,
        status: 'checking',
      }));

      const result = await registerDeviceForPushNotifications({
        uid,
        role,
        promptIfNeeded,
      });
      setNotificationState(result);
      return result;
    },
    []
  );

  useEffect(() => {
    let active = true;

    if (!user?.uid || !userProfile?.role) {
      setNotificationState(IDLE_NOTIFICATION_STATE);
      return () => {
        active = false;
      };
    }

    if (
      isTrustedAdmin(user.uid, userProfile) ||
      (userProfile.role !== USER_ROLES.CUSTOMER &&
        userProfile.role !== USER_ROLES.DEALER)
    ) {
      setNotificationState({
        status: 'skipped',
        permissionStatus: 'undetermined',
        canAskAgain: false,
        message: '',
      });
      return () => {
        active = false;
      };
    }

    setNotificationState((prev) => ({ ...prev, status: 'checking' }));
    registerDeviceForPushNotifications({
      uid: user.uid,
      role: userProfile.role,
      promptIfNeeded: true,
    })
      .then((result) => {
        if (active) {
          setNotificationState(result);
        }
      })
      .catch(() => {
        if (active) {
          setNotificationState({
            status: 'error',
            permissionStatus: 'undetermined',
            canAskAgain: true,
            message: 'Unable to set up push alerts right now.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, [user?.uid, userProfile?.role]);

  const register = async (formData) => {
    setAuthError('');
    isManualAuthActionRef.current = true;
    try {
      const { user: newUser, profile } = await registerWithEmail(formData);
      setUser(newUser);
      setUserProfile(profile);
      return profile;
    } catch (error) {
      const message = getFriendlyAuthError(error);
      setAuthError(message);
      throw new Error(message);
    } finally {
      isManualAuthActionRef.current = false;
    }
  };

  const login = async (credentials) => {
    setAuthError('');
    isManualAuthActionRef.current = true;
    try {
      const { user: signedInUser, profile } = await loginWithEmail(credentials);
      setUser(signedInUser);
      setUserProfile(profile);
      return profile;
    } catch (error) {
      const message = getFriendlyAuthError(error);
      setAuthError(message);
      throw new Error(message);
    } finally {
      isManualAuthActionRef.current = false;
    }
  };

  const logout = async () => {
    setAuthError('');
    const currentUid = user?.uid || auth.currentUser?.uid;
    await unregisterCurrentDevicePushToken(currentUid);
    await logoutUser();
    setUser(null);
    setUserProfile(null);
    setNotificationState(IDLE_NOTIFICATION_STATE);
  };

  const requestNotificationSetup = useCallback(async () => {
    return syncPushRegistration({
      targetUser: user,
      targetProfile: userProfile,
      promptIfNeeded: true,
    });
  }, [syncPushRegistration, user, userProfile]);

  const resetPassword = async (email) => {
    try {
      await sendPasswordReset(email);
    } catch (error) {
      throw new Error(getFriendlyAuthError(error));
    }
  };

  const clearAuthError = () => setAuthError('');

  const refreshProfile = async () => {
    if (!user?.uid) {
      return null;
    }
    const latest = await fetchUserProfile(user.uid);
    if (latest) {
      setUserProfile(latest);
    }
    return latest;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        initializing,
        authError,
        notificationState,
        requestNotificationSetup,
        clearAuthError,
        refreshProfile,
        register,
        login,
        logout,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}
