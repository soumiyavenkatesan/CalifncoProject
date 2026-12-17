import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { getPaymentStatusDisplay, ORDER_TYPES } from '../constants/orders';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { formatCurrency } from '../utils/formatters';

export default function OrderConfirmationScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { order } = route.params;

  const isDealerOrder = order?.orderType === ORDER_TYPES.DEALER;
  const paymentBadge = getPaymentStatusDisplay(order?.paymentStatus);

  const handleReturnHome = () => {
    navigation.popToTop();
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
        <View style={styles.successCircle}>
          <Ionicons name="checkmark-circle" size={64} color={COLORS.success} />
        </View>

        <Text style={styles.heading}>Order Placed Successfully!</Text>
        <Text style={styles.subheading}>
          Thank you for choosing Califnco. Your order has been recorded in Cloud
          Firestore.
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
            <Text style={styles.label}>Fulfilment Status</Text>
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText}>
                {order.orderStatus || 'Pending'}
              </Text>
            </View>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Payment Status</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: paymentBadge.bg },
              ]}
            >
              <Text
                style={[styles.statusBadgeText, { color: paymentBadge.text }]}
              >
                {paymentBadge.label}
              </Text>
            </View>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Total Items</Text>
            <Text style={styles.value}>{order.itemCount} units</Text>
          </View>

          <View style={[styles.row, styles.lastRow]}>
            <Text style={styles.label}>Total Amount</Text>
            <Text style={styles.totalAmount}>
              {formatCurrency(order.totalAmount)}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.addressHeading}>Delivering To</Text>
          <Text style={styles.addressName}>
            {order.deliveryAddress?.recipientName} •{' '}
            {order.deliveryAddress?.phone}
          </Text>
          <Text style={styles.addressLine}>
            {order.deliveryAddress?.street}, {order.deliveryAddress?.city},{' '}
            {order.deliveryAddress?.state} - {order.deliveryAddress?.postalCode}
          </Text>
        </View>

        <PrimaryButton
          title="View My Orders"
          iconName="receipt-outline"
          onPress={() => navigation.replace('OrderHistory')}
          style={styles.primaryAction}
        />

        <PrimaryButton
          title="Continue Shopping"
          variant="secondary"
          iconName="water-outline"
          onPress={handleReturnHome}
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
  successCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#ECFDF5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  heading: {
    fontSize: 24,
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
    maxWidth: 320,
  },
  card: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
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
  statusBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B45309',
  },
  totalAmount: {
    fontSize: 19,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  addressHeading: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  addressName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 3,
  },
  addressLine: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  primaryAction: {
    width: '100%',
    marginTop: SPACING.xs,
    marginBottom: SPACING.sm + 4,
  },
});
