import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useCart } from '../context/CartContext';
import { formatCurrency } from '../utils/formatters';

export default function ProductDetailsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { addToCart } = useCart();

  const { product, dealerPricing = null } = route.params;
  const isWholesale = Boolean(dealerPricing && dealerPricing.wholesalePrice);
  const minQty = isWholesale ? Math.max(1, Number(dealerPricing.minOrderQty) || 1) : 1;
  const unitPrice = isWholesale ? dealerPricing.wholesalePrice : product.retailPrice;
  const stock = Number(product.stockQuantity) || 0;

  const [quantity, setQuantity] = useState(minQty);

  const specEntries =
    product.specifications && typeof product.specifications === 'object'
      ? Object.entries(product.specifications)
      : [];

  const handleDecrease = () => {
    setQuantity((prev) => Math.max(minQty, prev - 1));
  };

  const handleIncrease = () => {
    setQuantity((prev) => (prev < stock ? prev + 1 : prev));
  };

  const handleAdd = () => {
    const added = addToCart({
      product,
      unitPrice,
      minOrderQty: minQty,
      quantityToAdd: quantity,
      isWholesale,
    });
    if (added) {
      Alert.alert(
        'Added to Cart',
        `${quantity} × ${product.productName} added to your cart.`,
        [
          { text: 'Continue Browsing', style: 'cancel' },
          { text: 'View Cart', onPress: () => navigation.navigate('Cart') },
        ]
      );
    }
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
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Product Details
        </Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Cart')}
          style={styles.iconBtn}
        >
          <Ionicons name="cart-outline" size={22} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + 12 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={{ uri: product.imageUrl }}
          style={styles.heroImage}
          resizeMode="cover"
        />

        <View style={styles.body}>
          <View style={styles.badgesRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>{product.category}</Text>
            </View>
            <View
              style={[
                styles.stockPill,
                stock > 0 ? styles.stockIn : styles.stockOut,
              ]}
            >
              <Text
                style={[
                  styles.stockPillText,
                  stock > 0 ? styles.stockInText : styles.stockOutText,
                ]}
              >
                {stock > 0 ? `${stock} in stock` : 'Out of stock'}
              </Text>
            </View>
          </View>

          <Text style={styles.brand}>{product.brand}</Text>
          <Text style={styles.title}>{product.productName}</Text>

          {/* Price Card */}
          <View style={styles.priceCard}>
            {isWholesale ? (
              <>
                <Text style={styles.wholesaleTag}>
                  APPROVED DEALER WHOLESALE PRICE
                </Text>
                <View style={styles.priceRow}>
                  <Text style={styles.priceValue}>
                    {formatCurrency(unitPrice)}
                  </Text>
                  <Text style={styles.retailStrike}>
                    Retail: {formatCurrency(product.retailPrice)}
                  </Text>
                </View>
                <Text style={styles.moqText}>
                  Minimum Order Quantity (MOQ): {minQty} units
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.retailTag}>RETAIL PRICE</Text>
                <Text style={styles.priceValue}>
                  {formatCurrency(product.retailPrice)}
                </Text>
              </>
            )}
          </View>

          <Text style={styles.sectionHeading}>Overview</Text>
          <Text style={styles.description}>{product.description}</Text>

          {specEntries.length > 0 ? (
            <View style={styles.specsCard}>
              <Text style={styles.sectionHeading}>Specifications</Text>
              {specEntries.map(([key, val]) => (
                <View key={key} style={styles.specRow}>
                  <Text style={styles.specKey}>
                    {key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase())}
                  </Text>
                  <Text style={styles.specVal}>{String(val)}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Quantity Picker + Add to Cart */}
          <View style={styles.qtyCard}>
            <View>
              <Text style={styles.qtyLabel}>Select Quantity</Text>
              {isWholesale ? (
                <Text style={styles.qtySubLabel}>Min {minQty} units</Text>
              ) : null}
            </View>

            <View style={styles.stepper}>
              <TouchableOpacity
                onPress={handleDecrease}
                disabled={quantity <= minQty || stock <= 0}
                style={[
                  styles.stepBtn,
                  (quantity <= minQty || stock <= 0) && styles.stepBtnDisabled,
                ]}
              >
                <Ionicons name="remove" size={18} color={COLORS.primaryDark} />
              </TouchableOpacity>
              <Text style={styles.qtyNumber}>{stock > 0 ? quantity : 0}</Text>
              <TouchableOpacity
                onPress={handleIncrease}
                disabled={quantity >= stock || stock <= 0}
                style={[
                  styles.stepBtn,
                  (quantity >= stock || stock <= 0) && styles.stepBtnDisabled,
                ]}
              >
                <Ionicons name="add" size={18} color={COLORS.primaryDark} />
              </TouchableOpacity>
            </View>
          </View>

          <PrimaryButton
            title={
              stock > 0
                ? `Add to Cart • ${formatCurrency(unitPrice * quantity)}`
                : 'Currently Out of Stock'
            }
            iconName="cart-outline"
            disabled={stock <= 0 || (isWholesale && stock < minQty)}
            onPress={handleAdd}
          />
        </View>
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
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    color: COLORS.white,
    fontSize: 16.5,
    fontWeight: '700',
    marginHorizontal: SPACING.sm,
  },
  scrollContent: {
    flexGrow: 1,
  },
  heroImage: {
    width: '100%',
    height: 240,
    backgroundColor: COLORS.primaryLight,
  },
  body: {
    padding: SPACING.lg,
  },
  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  categoryPill: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  categoryPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  stockPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  stockIn: {
    backgroundColor: '#ECFDF5',
  },
  stockOut: {
    backgroundColor: '#FEF2F2',
  },
  stockPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stockInText: {
    color: '#065F46',
  },
  stockOutText: {
    color: COLORS.error,
  },
  brand: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
    marginBottom: SPACING.md,
  },
  priceCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  retailTag: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    letterSpacing: 0.6,
  },
  wholesaleTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
    letterSpacing: 0.6,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  priceValue: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.primaryDark,
    marginTop: 2,
  },
  retailStrike: {
    fontSize: 14,
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  moqText: {
    marginTop: 6,
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.primary,
  },
  sectionHeading: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: COLORS.textSecondary,
    marginBottom: SPACING.lg,
  },
  specsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 12,
  },
  specKey: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    flex: 1,
  },
  specVal: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    flex: 1.3,
    textAlign: 'right',
  },
  qtyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  qtyLabel: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  qtySubLabel: {
    fontSize: 12,
    color: COLORS.primary,
    fontWeight: '600',
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepBtnDisabled: {
    opacity: 0.4,
  },
  qtyNumber: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    minWidth: 26,
    textAlign: 'center',
  },
});
