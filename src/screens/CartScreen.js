import React from 'react';
import {
  Alert,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { MAX_SKUS_PER_ORDER } from '../constants/orders';
import { DEALER_STATUS, USER_ROLES } from '../constants/roles';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/formatters';

export default function CartScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { userProfile } = useAuth();
  const {
    items,
    totalItems,
    subtotal,
    retailSubtotal,
    incrementQuantity,
    decrementQuantity,
    removeFromCart,
    clearCart,
  } = useCart();

  const isDealer = userProfile?.role === USER_ROLES.DEALER;
  const isApprovedDealer =
    isDealer && userProfile?.dealerStatus === DEALER_STATUS.APPROVED;
  const maxSkus = isDealer
    ? MAX_SKUS_PER_ORDER.dealer
    : MAX_SKUS_PER_ORDER.customer;

  const hasWholesaleItems = items.some((i) => i.isWholesale);
  const dealerSavings = Math.max(0, retailSubtotal - subtotal);

  const handleProceedToCheckout = () => {
    if (items.length === 0) {
      return;
    }

    if (isDealer && !isApprovedDealer) {
      Alert.alert(
        'Dealer Approval Required',
        'Only approved dealers can proceed to wholesale checkout.'
      );
      return;
    }

    if (items.length > maxSkus) {
      Alert.alert(
        'Order Item Limit',
        `A single ${isDealer ? 'wholesale' : 'retail'} order supports up to ${maxSkus} distinct products. Please remove ${items.length - maxSkus} item(s) to continue.`
      );
      return;
    }

    navigation.navigate('Checkout');
  };

  const handleClear = () => {
    Alert.alert('Clear Cart', 'Remove all items from your cart?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearCart },
    ]);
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
        <Text style={styles.topBarTitle}>Your Cart ({totalItems})</Text>
        {items.length > 0 ? (
          <TouchableOpacity onPress={handleClear} style={styles.iconBtn}>
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.iconPlaceholder} />
        )}
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconCircle}>
            <Ionicons name="cart-outline" size={42} color={COLORS.primary} />
          </View>
          <Text style={styles.emptyTitle}>Your Cart Is Empty</Text>
          <Text style={styles.emptySubtitle}>
            Browse Califnco water purifiers, dispensers, pumps, and filters to add
            items to your cart.
          </Text>
          <PrimaryButton
            title="Browse Products"
            iconName="arrow-back"
            onPress={() => navigation.goBack()}
            style={styles.browseBtn}
          />
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => item.productId}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const lineTotal = item.unitPrice * item.quantity;
              const atMoq = item.isWholesale && item.quantity <= item.minOrderQty;

              return (
                <View style={styles.cartCard}>
                  <Image
                    source={{ uri: item.product.imageUrl }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                  <View style={styles.cardBody}>
                    <View style={styles.cardTopRow}>
                      <Text style={styles.productName} numberOfLines={2}>
                        {item.product.productName}
                      </Text>
                      <TouchableOpacity
                        onPress={() => removeFromCart(item.productId)}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={19}
                          color={COLORS.error}
                        />
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.unitLine}>
                      {formatCurrency(item.unitPrice)} each
                      {item.isWholesale
                        ? ` (Wholesale • MOQ ${item.minOrderQty})`
                        : ''}
                    </Text>

                    <View style={styles.cardBottomRow}>
                      <View style={styles.stepper}>
                        <TouchableOpacity
                          onPress={() => decrementQuantity(item.productId)}
                          disabled={atMoq}
                          style={[
                            styles.stepBtn,
                            atMoq && styles.stepBtnDisabled,
                          ]}
                        >
                          <Ionicons
                            name="remove"
                            size={16}
                            color={COLORS.primaryDark}
                          />
                        </TouchableOpacity>
                        <Text style={styles.qtyText}>{item.quantity}</Text>
                        <TouchableOpacity
                          onPress={() => incrementQuantity(item.productId)}
                          style={styles.stepBtn}
                        >
                          <Ionicons
                            name="add"
                            size={16}
                            color={COLORS.primaryDark}
                          />
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.lineTotal}>
                        {formatCurrency(lineTotal)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            }}
          />

          <View
            style={[
              styles.summaryBar,
              { paddingBottom: Math.max(insets.bottom, SPACING.md) },
            ]}
          >
            {hasWholesaleItems && dealerSavings > 0 ? (
              <View style={styles.savingsRow}>
                <Text style={styles.savingsLabel}>Wholesale Savings</Text>
                <Text style={styles.savingsValue}>
                  -{formatCurrency(dealerSavings)}
                </Text>
              </View>
            ) : null}

            <View style={styles.subtotalRow}>
              <Text style={styles.subtotalLabel}>
                Subtotal ({totalItems} {totalItems === 1 ? 'item' : 'items'})
              </Text>
              <Text style={styles.subtotalValue}>
                {formatCurrency(subtotal)}
              </Text>
            </View>

            <PrimaryButton
              title={
                isDealer ? 'Proceed to Bulk Checkout' : 'Proceed to Checkout'
              }
              iconName="arrow-forward"
              onPress={handleProceedToCheckout}
            />
          </View>
        </>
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
    width: 44,
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.white,
    fontSize: 16.5,
    fontWeight: '700',
  },
  clearText: {
    color: COLORS.primaryLight,
    fontSize: 13.5,
    fontWeight: '700',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
  },
  emptyIconCircle: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
  },
  browseBtn: {
    width: '100%',
  },
  listContent: {
    padding: SPACING.md,
  },
  cartCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm + 4,
    marginBottom: SPACING.sm + 4,
    ...SHADOWS.card,
  },
  thumb: {
    width: 78,
    height: 78,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
    marginRight: SPACING.md,
  },
  cardBody: {
    flex: 1,
    justifyContent: 'space-between',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  productName: {
    flex: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  unitLine: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
    marginBottom: 8,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  qtyText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    minWidth: 22,
    textAlign: 'center',
  },
  lineTotal: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  summaryBar: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  savingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  savingsLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#047857',
  },
  savingsValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#047857',
  },
  subtotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm + 2,
  },
  subtotalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtotalValue: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  stageNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 6,
  },
  stageNoteText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
});
