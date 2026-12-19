import React, { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Notifications from 'expo-notifications';

import { COLORS } from '../constants/colors';
import { isTrustedAdmin, USER_ROLES } from '../constants/roles';
import { useAuth } from '../context/AuthContext';
import { fetchOrderById } from '../services/paymentService';
import { fetchServiceBookingById } from '../services/serviceBookingService';
import AdminDashboard from '../screens/AdminDashboard';
import AdminProductFormScreen from '../screens/AdminProductFormScreen';
import CartScreen from '../screens/CartScreen';
import CheckoutScreen from '../screens/CheckoutScreen';
import CustomerDashboard from '../screens/CustomerDashboard';
import DealerDashboard from '../screens/DealerDashboard';
import LoginScreen from '../screens/LoginScreen';
import MyServicesScreen from '../screens/MyServicesScreen';
import OrderConfirmationScreen from '../screens/OrderConfirmationScreen';
import OrderDetailsScreen from '../screens/OrderDetailsScreen';
import OrderHistoryScreen from '../screens/OrderHistoryScreen';
import PaymentResultScreen from '../screens/PaymentResultScreen';
import ProductDetailsScreen from '../screens/ProductDetailsScreen';
import RazorpayCheckoutScreen from '../screens/RazorpayCheckoutScreen';
import RegisterScreen from '../screens/RegisterScreen';
import ServiceBookingScreen from '../screens/ServiceBookingScreen';
import ServiceConfirmationScreen from '../screens/ServiceConfirmationScreen';
import ServiceDetailsScreen from '../screens/ServiceDetailsScreen';
import WelcomeScreen from '../screens/WelcomeScreen';

const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef();

function RoleStack({ user, profile }) {
  if (isTrustedAdmin(user?.uid, profile)) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="AdminDashboard" component={AdminDashboard} />
        <Stack.Screen
          name="AdminProductForm"
          component={AdminProductFormScreen}
        />
        <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
        <Stack.Screen name="ServiceDetails" component={ServiceDetailsScreen} />
      </Stack.Navigator>
    );
  }

  if (profile.role === USER_ROLES.DEALER) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="DealerDashboard" component={DealerDashboard} />
        <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} />
        <Stack.Screen name="Cart" component={CartScreen} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} />
        <Stack.Screen
          name="RazorpayCheckout"
          component={RazorpayCheckoutScreen}
        />
        <Stack.Screen name="PaymentResult" component={PaymentResultScreen} />
        <Stack.Screen
          name="OrderConfirmation"
          component={OrderConfirmationScreen}
        />
        <Stack.Screen name="OrderHistory" component={OrderHistoryScreen} />
        <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="CustomerDashboard" component={CustomerDashboard} />
      <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} />
      <Stack.Screen name="Cart" component={CartScreen} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} />
      <Stack.Screen
        name="RazorpayCheckout"
        component={RazorpayCheckoutScreen}
      />
      <Stack.Screen name="PaymentResult" component={PaymentResultScreen} />
      <Stack.Screen
        name="OrderConfirmation"
        component={OrderConfirmationScreen}
      />
      <Stack.Screen name="OrderHistory" component={OrderHistoryScreen} />
      <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
      <Stack.Screen name="ServiceBooking" component={ServiceBookingScreen} />
      <Stack.Screen
        name="ServiceConfirmation"
        component={ServiceConfirmationScreen}
      />
      <Stack.Screen name="MyServices" component={MyServicesScreen} />
      <Stack.Screen name="ServiceDetails" component={ServiceDetailsScreen} />
    </Stack.Navigator>
  );
}

function AuthStack() {
  return (
    <Stack.Navigator
      initialRouteName="Welcome"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { user, userProfile, initializing, refreshProfile } = useAuth();
  const isNavReadyRef = useRef(false);
  const pendingTapDataRef = useRef(null);
  const handledNotificationIdsRef = useRef(new Set());

  const routeFromNotificationData = useCallback(
    async (data) => {
      if (!data || typeof data !== 'object') {
        return;
      }

      if (!user?.uid || !userProfile?.role || !isNavReadyRef.current || !navigationRef.isReady()) {
        pendingTapDataRef.current = data;
        return;
      }

      if (isTrustedAdmin(user.uid, userProfile)) {
        return;
      }

      try {
        if (data.type === 'order_status' && data.orderId) {
          const order = await fetchOrderById(String(data.orderId)).catch(() => null);
          if (order) {
            navigationRef.navigate('OrderDetails', { order, isAdminView: false });
          } else {
            navigationRef.navigate('OrderHistory');
          }
          return;
        }

        if (
          data.type === 'service_status' &&
          data.bookingId &&
          userProfile.role === USER_ROLES.CUSTOMER
        ) {
          const booking = await fetchServiceBookingById(
            String(data.bookingId)
          ).catch(() => null);
          if (booking) {
            navigationRef.navigate('ServiceDetails', {
              booking,
              isAdminView: false,
            });
          } else {
            navigationRef.navigate('MyServices');
          }
          return;
        }

        if (
          data.type === 'dealer_status' &&
          userProfile.role === USER_ROLES.DEALER
        ) {
          await refreshProfile().catch(() => {});
          navigationRef.navigate('DealerDashboard');
        }
      } catch (_navError) {
        // Ignore navigation errors from stale notifications.
      }
    },
    [user?.uid, userProfile, refreshProfile]
  );

  useEffect(() => {
    if (Platform.OS === 'web') {
      return undefined;
    }

    const processResponse = (response) => {
      const requestId = response?.notification?.request?.identifier;
      if (requestId && handledNotificationIdsRef.current.has(requestId)) {
        return;
      }
      if (requestId) {
        handledNotificationIdsRef.current.add(requestId);
      }
      const data = response?.notification?.request?.content?.data;
      if (data) {
        routeFromNotificationData(data);
      }
    };

    const subscription =
      Notifications.addNotificationResponseReceivedListener(processResponse);

    Notifications.getLastNotificationResponseAsync()
      .then((lastResponse) => {
        if (lastResponse) {
          processResponse(lastResponse);
        }
      })
      .catch(() => {});

    return () => {
      subscription.remove();
    };
  }, [routeFromNotificationData]);

  useEffect(() => {
    if (
      user?.uid &&
      userProfile?.role &&
      isNavReadyRef.current &&
      pendingTapDataRef.current
    ) {
      const data = pendingTapDataRef.current;
      pendingTapDataRef.current = null;
      routeFromNotificationData(data);
    }
  }, [user?.uid, userProfile?.role, routeFromNotificationData]);

  if (initializing) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading Califnco...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={() => {
        isNavReadyRef.current = true;
        if (user?.uid && userProfile?.role && pendingTapDataRef.current) {
          const data = pendingTapDataRef.current;
          pendingTapDataRef.current = null;
          routeFromNotificationData(data);
        }
      }}
    >
      {user && userProfile ? (
        <RoleStack user={user} profile={userProfile} />
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
});
