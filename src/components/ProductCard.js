import React from 'react';
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { formatCurrency } from '../utils/formatters';

/**
 * Product card shared by Customer Catalog and Approved Dealer Catalog.
 * Never displays wholesale pricing unless `dealerPricing` is explicitly passed.
 */
export default function ProductCard({
  product,
  dealerPricing = null,
  onPress,
  onAddToCart,
}) {
  const isOutOfStock = (Number(product.stockQuantity) || 0) <= 0;
  const hasWholesale = Boolean(dealerPricing && dealerPricing.wholesalePrice);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={styles.card}
    >
      <View style={styles.imageWrapper}>
        <Image
          source={{ uri: product.imageUrl }}
          style={styles.image}
          resizeMode="cover"
        />
        <View style={styles.categoryBadge}>
          <Text style={styles.categoryBadgeText} numberOfLines={1}>
            {product.category}
          </Text>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.metaRow}>
          <Text style={styles.brand}>{product.brand}</Text>
          <View
            style={[
              styles.stockBadge,
              isOutOfStock ? styles.outStockBadge : styles.inStockBadge,
            ]}
          >
            <Text
              style={[
                styles.stockText,
                isOutOfStock ? styles.outStockText : styles.inStockText,
              ]}
            >
              {isOutOfStock
                ? 'Out of Stock'
                : `In Stock (${product.stockQuantity})`}
            </Text>
          </View>
        </View>

        <Text style={styles.name} numberOfLines={2}>
          {product.productName}
        </Text>

        <Text style={styles.description} numberOfLines={2}>
          {product.description}
        </Text>

        <View style={styles.footer}>
          <View style={styles.priceBlock}>
            {hasWholesale ? (
              <>
                <Text style={styles.wholesaleLabel}>
                  Wholesale • MOQ {dealerPricing.minOrderQty || 1}
                </Text>
                <View style={styles.priceLine}>
                  <Text style={styles.price}>
                    {formatCurrency(dealerPricing.wholesalePrice)}
                  </Text>
                  <Text style={styles.strikeRetail}>
                    {formatCurrency(product.retailPrice)}
                  </Text>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.retailLabel}>Retail Price</Text>
                <Text style={styles.price}>
                  {formatCurrency(product.retailPrice)}
                </Text>
              </>
            )}
          </View>

          <TouchableOpacity
            onPress={onAddToCart}
            disabled={isOutOfStock}
            activeOpacity={0.82}
            style={[styles.addBtn, isOutOfStock && styles.addBtnDisabled]}
          >
            <Ionicons name="cart-outline" size={16} color={COLORS.white} />
            <Text style={styles.addBtnText}>
              {hasWholesale ? `Add ${dealerPricing.minOrderQty || 1}+` : 'Add'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
    overflow: 'hidden',
    ...SHADOWS.card,
  },
  imageWrapper: {
    height: 155,
    backgroundColor: COLORS.primaryLight,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  categoryBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(10, 37, 64, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    maxWidth: '80%',
  },
  categoryBadgeText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
  },
  content: {
    padding: SPACING.md,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  brand: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  stockBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  inStockBadge: {
    backgroundColor: '#ECFDF5',
  },
  outStockBadge: {
    backgroundColor: '#FEF2F2',
  },
  stockText: {
    fontSize: 11,
    fontWeight: '700',
  },
  inStockText: {
    color: '#065F46',
  },
  outStockText: {
    color: COLORS.error,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  description: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm + 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm + 2,
  },
  priceBlock: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  retailLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  wholesaleLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
  },
  priceLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  price: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  strikeRetail: {
    fontSize: 13,
    color: COLORS.textMuted,
    textDecorationLine: 'line-through',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.sm + 2,
    gap: 6,
  },
  addBtnDisabled: {
    backgroundColor: COLORS.textMuted,
    opacity: 0.6,
  },
  addBtnText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '700',
  },
});
