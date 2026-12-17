import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import {
  getPaymentStatusDisplay,
  ORDER_TYPES,
  PAYMENT_STATUS,
} from '../constants/orders';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { createPaymentOrder } from '../services/paymentService';
import { formatCurrency } from '../utils/formatters';

export default function PaymentResultScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { outcome, reason, order } = route.params;

  const [retrying, setRetrying] = useState(false);

  const isPaid = outcome === PAYMENT_STATUS.PAID;
  const isCancelled = outcome === PAYMENT_STATUS.CANCELLED;
  const isDealerOrder = order?.orderType === ORDER_TYPES.DEALER;
  const paymentDisplay = getPaymentStatusDisplay(
    order?.paymentStatus || outcome
  );

  const handleRetryPayment = async () => {
    if (retrying) {
      return;
    }

    setRetrying(true);
    try {
      const paymentOrder = await createPaymentOrder(order.orderId);
      navigation.replace('RazorpayCheckout', {
        order,
        paymentOrder,
      });
    } catch (error) {
      Alert.alert(
        'Retry Unavailable',
        error?.message || 'Could not start a new payment session.'
      );
    } finally {
      setRetrying(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: Math.max(insets.top, SPACING.lg) + 12,
            paddingBottom: Math.max(insets.bottom, SPACING.lg) + 12,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.iconCircle,
            isPaid
              ? styles.successCircle
              : isCancelled
              ? styles.cancelCircle
              : styles.failCircle,
          ]}
        >
          <Ionicons
            name={
              isPaid
                ? 'checkmark-circle'
                : isCancelled
                ? 'close-circle-outline'
                : 'alert-circle'
            }
            size={64}
            color={
              isPaid
                ? COLORS.success
                : isCancelled
                ? COLORS.warning
                : COLORS.error
            }
          />
        </View>

        <Text style={styles.heading}>
          {isPaid
            ? 'Payment Verified & Successful!'
            : isCancelled
            ? 'Payment Cancelled'
            : 'Payment Failed'}
        </Text>

        <Text style={styles.subheading}>
          {isPaid
            ? 'Your Razorpay Test Mode payment was verified securely by the Califnco server.'
            : reason ||
              'Your order was saved safely, but payment was not completed. You can retry anytime.'}
        </Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Order ID</Text>
            <Text style={styles.orderId}>{order.orderId}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Order Type</Text>
            <Text style={styles.value}>
              {isDealerOrder ? 'Dealer Wholesale' : 'Customer Retail'}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Payment Status</Text>
            <View
              style={[styles.badge, { backgroundColor: paymentDisplay.bg }]}
            >
              <Text style={[styles.badgeText, { color: paymentDisplay.text }]}>
                {paymentDisplay.label}
              </Text>
            </View>
          </View>

          {order?.razorpayPaymentId ? (
            <View style={styles.row}>
              <Text style={styles.label}>Razorpay Payment ID</Text>
              <Text style={styles.monoValue}>{order.razorpayPaymentId}</Text>
            </View>
          ) : null}

          {order?.paymentMethod ? (
            <View style={styles.row}>
              <Text style={styles.label}>Method</Text>
              <Text style={styles.value}>
                {String(order.paymentMethod).toUpperCase()}
              </Text>
            </View>
          ) : null}

          <View style={styles.row}>
            <Text style={styles.label}>Fulfilment Status</Text>
            <Text style={styles.value}>{order.orderStatus || 'Pending'}</Text>
          </View>

          <View style={[styles.row, styles.lastRow]}>
            <Text style={styles.label}>
              {isPaid ? 'Amount Paid' : 'Order Total'}
            </Text>
            <Text style={styles.totalAmount}>
              {formatCurrency(order.amountPaid || order.totalAmount)}
            </Text>
          </View>
        </View>

        {!isPaid ? (
          <PrimaryButton
            title="Retry Payment"
            iconName="refresh-outline"
            loading={retrying}
            onPress={handleRetryPayment}
            style={styles.primaryAction}
          />
        ) : null}

        <PrimaryButton
          title="View Order Details"
          variant={isPaid ? 'primary' : 'secondary'}
          iconName="receipt-outline"
          onPress={() =>
            navigation.replace('OrderDetails', {
              order,
              isAdminView: false,
            })
          }
          style={styles.primaryAction}
        />

        <PrimaryButton
          title="View My Orders"
          variant="secondary"
          iconName="list-outline"
          onPress={() => navigation.replace('OrderHistory')}
          style={styles.secondaryAction}
        />

        <PrimaryButton
          title="Continue Shopping"
          variant="secondary"
          iconName="water-outline"
          onPress={() => navigation.popToTop()}
          style={styles.secondaryAction}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  successCircle: {
    backgroundColor: '#ECFDF5',
  },
  cancelCircle: {
    backgroundColor: '#FEF3C7',
  },
  failCircle: {
    backgroundColor: '#FEF2F2',
  },
  heading: {
    fontSize: 23,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 6,
  },
  subheading: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
    maxWidth: 330,
  },
  card: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  lastRow: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  orderId: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  value: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  monoValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
    maxWidth: '58%',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  totalAmount: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  primaryAction: {
    width: '100%',
    marginBottom: SPACING.sm + 4,
  },
  secondaryAction: {
    width: '100%',
    marginBottom: SPACING.sm + 4,
  },
});
