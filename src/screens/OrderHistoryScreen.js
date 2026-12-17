import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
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
  ORDER_TYPES,
} from '../constants/orders';
import { USER_ROLES } from '../constants/roles';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { fetchOrdersForBuyer } from '../services/orderService';
import { getFriendlyAuthError } from '../utils/authErrors';
import { formatCurrency, formatDateTime } from '../utils/formatters';

export default function OrderHistoryScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user, userProfile } = useAuth();

  const isDealer = userProfile?.role === USER_ROLES.DEALER;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadOrders = useCallback(async () => {
    if (!user?.uid) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setErrorMessage('');
      const result = await fetchOrdersForBuyer(user.uid);
      setOrders(result);
    } catch (error) {
      setErrorMessage(getFriendlyAuthError(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.uid]);

  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders])
  );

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
        <Text style={styles.topBarTitle}>
          {isDealer ? 'Dealer Order History' : 'My Orders'}
        </Text>
        <View style={styles.iconPlaceholder} />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.centerText}>Loading your orders...</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.orderId || item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadOrders();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="receipt-outline"
                  size={40}
                  color={COLORS.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>No Orders Placed Yet</Text>
              <Text style={styles.emptySubtitle}>
                Once you place an order from your cart, it will appear here with
                real-time fulfilment updates.
              </Text>
              <PrimaryButton
                title="Browse Products"
                iconName="water-outline"
                onPress={() => navigation.goBack()}
                style={styles.browseBtn}
              />
            </View>
          }
          renderItem={({ item }) => {
            const statusStyle = getOrderStatusColors(item.orderStatus);
            const paymentDisplay = getPaymentStatusDisplay(item.paymentStatus);
            const itemCount = item.itemCount || item.items?.length || 0;
            const firstItemName = item.items?.[0]?.productName || 'Order items';
            const extraCount = (item.items?.length || 0) - 1;

            return (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() =>
                  navigation.navigate('OrderDetails', {
                    order: item,
                    isAdminView: false,
                  })
                }
                style={styles.orderCard}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.orderIdBlock}>
                    <Text style={styles.orderId}>{item.orderId}</Text>
                    <Text style={styles.dateText}>
                      {formatDateTime(item.createdAt)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: statusStyle.bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: statusStyle.text },
                      ]}
                    >
                      {item.orderStatus || 'Pending'}
                    </Text>
                  </View>
                </View>

                <Text style={styles.itemsPreview} numberOfLines={1}>
                  {firstItemName}
                  {extraCount > 0 ? ` + ${extraCount} more` : ''}
                </Text>

                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>
                    {itemCount} {itemCount === 1 ? 'unit' : 'units'} •{' '}
                    {item.orderType === ORDER_TYPES.DEALER
                      ? 'Wholesale'
                      : 'Retail'}
                  </Text>
                  <View
                    style={[
                      styles.paymentBadge,
                      { backgroundColor: paymentDisplay.bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.paymentBadgeText,
                        { color: paymentDisplay.text },
                      ]}
                    >
                      {paymentDisplay.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardFooter}>
                  <View>
                    <Text style={styles.totalAmount}>
                      {formatCurrency(item.totalAmount)}
                    </Text>
                    {item.razorpayPaymentId ? (
                      <Text style={styles.paymentIdSub}>
                        Pay ID: {item.razorpayPaymentId}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.viewDetailsRow}>
                    <Text style={styles.viewDetailsText}>View Details</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={COLORS.primary}
                    />
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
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
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerText: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  listContent: {
    padding: SPACING.md,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm + 4,
    marginBottom: SPACING.md,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.lg,
    ...SHADOWS.card,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  browseBtn: {
    width: '100%',
  },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm + 4,
    ...SHADOWS.card,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  orderIdBlock: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  orderId: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  dateText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  itemsPreview: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  metaText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  paymentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  paymentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  paymentIdSub: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  viewDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  viewDetailsText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
