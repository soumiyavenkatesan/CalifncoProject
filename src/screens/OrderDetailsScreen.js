import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import {
  getOrderStatusColors,
  getPaymentStatusDisplay,
  ORDER_STATUS_LIST,
  ORDER_TYPES,
  PAYMENT_STATUS,
} from '../constants/orders';
import { isTrustedAdmin } from '../constants/roles';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { updateOrderStatusAsAdmin } from '../services/orderService';
import { createPaymentOrder, fetchOrderById } from '../services/paymentService';
import { getFriendlyAuthError } from '../utils/authErrors';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export default function OrderDetailsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { user, userProfile } = useAuth();
  const { order: initialOrder, isAdminView = false } = route.params;

  const [order, setOrder] = useState(initialOrder);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [startingPayment, setStartingPayment] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchOrderById(initialOrder.orderId)
        .then((latest) => {
          if (active && latest) {
            setOrder(latest);
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [initialOrder.orderId])
  );

  const canManageStatus =
    isAdminView && isTrustedAdmin(user?.uid, userProfile);

  const statusColors = getOrderStatusColors(order.orderStatus);
  const paymentDisplay = getPaymentStatusDisplay(order.paymentStatus);
  const isDealerOrder = order.orderType === ORDER_TYPES.DEALER;
  const canBuyerPay =
    !isAdminView &&
    order.paymentStatus !== PAYMENT_STATUS.PAID &&
    order.orderStatus !== 'Cancelled';

  const handlePayOrRetry = async () => {
    if (startingPayment || !canBuyerPay) {
      return;
    }
    setStartingPayment(true);
    try {
      const paymentOrder = await createPaymentOrder(order.orderId);
      navigation.navigate('RazorpayCheckout', {
        order,
        paymentOrder,
      });
    } catch (error) {
      Alert.alert(
        'Payment Unavailable',
        error?.message || 'Could not start Razorpay checkout.'
      );
    } finally {
      setStartingPayment(false);
    }
  };

  const handleAdminStatusChange = (nextStatus) => {
    if (!canManageStatus || nextStatus === order.orderStatus || updatingStatus) {
      return;
    }

    Alert.alert(
      'Update Fulfilment Status',
      `Change order ${order.orderId} status from "${order.orderStatus}" to "${nextStatus}"?\n\nPayment status (${paymentDisplay.label}) will remain separate.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Update',
          onPress: async () => {
            setUpdatingStatus(true);
            try {
              await updateOrderStatusAsAdmin(order.orderId, nextStatus);
              setOrder((prev) => ({
                ...prev,
                orderStatus: nextStatus,
                updatedAt: new Date(),
              }));
            } catch (error) {
              Alert.alert('Update Failed', getFriendlyAuthError(error));
            } finally {
              setUpdatingStatus(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { paddingTop: Math.max(insets.top, SPACING.sm) + 6 },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Order Details</Text>
        <View style={styles.iconPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + 12 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Order Summary Header Card */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.orderId}>{order.orderId}</Text>
              <Text style={styles.dateText}>
                Placed: {formatDateTime(order.createdAt)}
              </Text>
            </View>
            <View
              style={[
                styles.typeBadge,
                {
                  backgroundColor: isDealerOrder ? '#EDE9FE' : COLORS.primaryLight,
                },
              ]}
            >
              <Text
                style={[
                  styles.typeBadgeText,
                  { color: isDealerOrder ? '#5B21B6' : COLORS.primaryDark },
                ]}
              >
                {isDealerOrder ? 'DEALER ORDER' : 'CUSTOMER ORDER'}
              </Text>
            </View>
          </View>

          <View style={styles.statusPairRow}>
            <View style={styles.statusCol}>
              <Text style={styles.statusColLabel}>Fulfilment Status</Text>
              <View
                style={[styles.pill, { backgroundColor: statusColors.bg }]}
              >
                <Text style={[styles.pillText, { color: statusColors.text }]}>
                  {order.orderStatus || 'Pending'}
                </Text>
              </View>
            </View>

            <View style={styles.statusCol}>
              <Text style={styles.statusColLabel}>Payment Status</Text>
              <View
                style={[styles.pill, { backgroundColor: paymentDisplay.bg }]}
              >
                <Text
                  style={[styles.pillText, { color: paymentDisplay.text }]}
                >
                  {paymentDisplay.label}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Admin Fulfilment Status Management */}
        {canManageStatus ? (
          <View style={styles.card}>
            <View style={styles.adminHeaderRow}>
              <Text style={styles.cardTitle}>Update Fulfilment Status</Text>
              {updatingStatus ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : null}
            </View>
            <Text style={styles.adminHint}>
              Tap a status below to update order progress. Payment status stays
              independent.
            </Text>
            <View style={styles.statusChipsGrid}>
              {ORDER_STATUS_LIST.map((statusOption) => {
                const selected = order.orderStatus === statusOption;
                return (
                  <TouchableOpacity
                    key={statusOption}
                    disabled={updatingStatus}
                    onPress={() => handleAdminStatusChange(statusOption)}
                    style={[
                      styles.statusChip,
                      selected
                        ? styles.statusChipSelected
                        : styles.statusChipIdle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusChipText,
                        selected && styles.statusChipTextSelected,
                      ]}
                    >
                      {statusOption}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Buyer & Delivery Details */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Delivery & Contact Details</Text>
          <Text style={styles.buyerName}>
            {order.deliveryAddress?.recipientName || order.buyerName}
          </Text>
          <Text style={styles.detailText}>
            Phone: {order.deliveryAddress?.phone || order.buyerPhone}
          </Text>
          {order.buyerEmail ? (
            <Text style={styles.detailText}>Email: {order.buyerEmail}</Text>
          ) : null}
          <Text style={[styles.detailText, { marginTop: 6 }]}>
            {order.deliveryAddress?.street}, {order.deliveryAddress?.city},{' '}
            {order.deliveryAddress?.state} - {order.deliveryAddress?.postalCode}
          </Text>
          {order.deliveryAddress?.notes ? (
            <Text style={styles.notesText}>
              Note: {order.deliveryAddress.notes}
            </Text>
          ) : null}
          {isAdminView ? (
            <Text style={styles.uidMeta}>
              Buyer UID: {order.userId}
            </Text>
          ) : null}
        </View>

        {/* Ordered Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Items Ordered ({order.itemCount || order.items?.length || 0} units)
          </Text>

          {(order.items || []).map((item) => (
            <View key={item.productId} style={styles.itemRow}>
              <Image
                source={{ uri: item.imageUrl }}
                style={styles.itemThumb}
                resizeMode="cover"
              />
              <View style={styles.itemBody}>
                <Text style={styles.itemName} numberOfLines={2}>
                  {item.productName}
                </Text>
                <Text style={styles.itemMeta}>
                  Qty: {item.quantity} × {formatCurrency(item.unitPrice)}
                  {item.isWholesale ? ' (Wholesale)' : ''}
                </Text>
              </View>
              <Text style={styles.itemLineTotal}>
                {formatCurrency(item.lineTotal)}
              </Text>
            </View>
          ))}

          <View style={styles.totalsRow}>
            <Text style={styles.totalLabel}>Order Total</Text>
            <Text style={styles.totalValue}>
              {formatCurrency(order.totalAmount)}
            </Text>
          </View>
        </View>

        {/* Payment Verification Details (Read-Only from Firestore) */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Payment Information</Text>

          <View style={styles.payDetailRow}>
            <Text style={styles.payDetailLabel}>Payment Status</Text>
            <Text style={[styles.payDetailValue, { color: paymentDisplay.text }]}>
              {paymentDisplay.label}
            </Text>
          </View>

          <View style={styles.payDetailRow}>
            <Text style={styles.payDetailLabel}>Currency</Text>
            <Text style={styles.payDetailValue}>{order.currency || 'INR'}</Text>
          </View>

          {order.amountPaid ? (
            <View style={styles.payDetailRow}>
              <Text style={styles.payDetailLabel}>Amount Paid</Text>
              <Text style={styles.payDetailValue}>
                {formatCurrency(order.amountPaid)}
              </Text>
            </View>
          ) : null}

          {order.paymentMethod ? (
            <View style={styles.payDetailRow}>
              <Text style={styles.payDetailLabel}>Payment Method</Text>
              <Text style={styles.payDetailValue}>
                {String(order.paymentMethod).toUpperCase()}
              </Text>
            </View>
          ) : null}

          {order.razorpayOrderId ? (
            <View style={styles.payDetailRow}>
              <Text style={styles.payDetailLabel}>Razorpay Order ID</Text>
              <Text style={styles.payDetailMono}>{order.razorpayOrderId}</Text>
            </View>
          ) : null}

          {order.razorpayPaymentId ? (
            <View style={styles.payDetailRow}>
              <Text style={styles.payDetailLabel}>Razorpay Payment ID</Text>
              <Text style={styles.payDetailMono}>{order.razorpayPaymentId}</Text>
            </View>
          ) : null}

          {order.paymentVerifiedAt ? (
            <View style={styles.payDetailRow}>
              <Text style={styles.payDetailLabel}>Verified At</Text>
              <Text style={styles.payDetailValue}>
                {formatDateTime(order.paymentVerifiedAt)}
              </Text>
            </View>
          ) : null}

          {order.paymentFailureReason ? (
            <View style={[styles.payDetailRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.payDetailLabel}>Last Attempt Note</Text>
              <Text style={[styles.payDetailMono, { color: COLORS.error }]}>
                {order.paymentFailureReason}
              </Text>
            </View>
          ) : null}
        </View>

        {canBuyerPay ? (
          <PrimaryButton
            title={
              order.paymentStatus === PAYMENT_STATUS.FAILED ||
              order.paymentStatus === PAYMENT_STATUS.CANCELLED
                ? `Retry Payment • ${formatCurrency(order.totalAmount)}`
                : `Pay Now • ${formatCurrency(order.totalAmount)}`
            }
            iconName="card-outline"
            loading={startingPayment}
            onPress={handlePayOrRetry}
          />
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm + 4,
  },
  iconBtn: {
    padding: 6,
  },
  iconPlaceholder: {
    width: 34,
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.white,
    fontSize: 16.5,
    fontWeight: '700',
  },
  scrollContent: {
    padding: SPACING.md,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
    gap: 8,
  },
  orderId: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  dateText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  statusPairRow: {
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm + 4,
  },
  statusCol: {
    flex: 1,
  },
  statusColLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginBottom: 5,
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '800',
  },
  adminHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  adminHint: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm + 4,
  },
  statusChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm + 2,
    borderWidth: 1.5,
  },
  statusChipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  statusChipIdle: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  statusChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  statusChipTextSelected: {
    color: COLORS.white,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  buyerName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  detailText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  notesText: {
    fontSize: 13,
    fontStyle: 'italic',
    color: COLORS.primaryDark,
    marginTop: 6,
  },
  uidMeta: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  itemThumb: {
    width: 54,
    height: 54,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
    marginRight: SPACING.sm + 4,
  },
  itemBody: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  itemMeta: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemLineTotal: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: SPACING.md,
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  payDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  payDetailLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  payDetailValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'right',
  },
  payDetailMono: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
    flex: 1,
    textAlign: 'right',
  },
});
