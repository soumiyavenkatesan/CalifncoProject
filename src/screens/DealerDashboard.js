import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import CatalogSearchBar from '../components/CatalogSearchBar';
import CategoryFilterBar from '../components/CategoryFilterBar';
import NotificationStatusBanner from '../components/NotificationStatusBanner';
import PrimaryButton from '../components/PrimaryButton';
import ProductCard from '../components/ProductCard';
import { COLORS } from '../constants/colors';
import { DEALER_STATUS } from '../constants/roles';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  fetchActiveProducts,
  fetchCategories,
  fetchDealerPricingMap,
} from '../services/catalogService';
import { getFriendlyAuthError } from '../utils/authErrors';

export default function DealerDashboard({ navigation }) {
  const insets = useSafeAreaInsets();
  const {
    userProfile,
    notificationState,
    requestNotificationSetup,
    refreshProfile,
    logout,
  } = useAuth();
  const { totalItems, addToCart } = useCart();

  const dealerStatus = userProfile?.dealerStatus || DEALER_STATUS.PENDING;
  const isApproved = dealerStatus === DEALER_STATUS.APPROVED;

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pricingMap, setPricingMap] = useState({});
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(isApproved);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadDealerCatalog = useCallback(async () => {
    if (!isApproved) {
      setProducts([]);
      setPricingMap({});
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setErrorMessage('');
      const [catList, prodList, dealerPrices] = await Promise.all([
        fetchCategories(),
        fetchActiveProducts(),
        fetchDealerPricingMap(),
      ]);
      setCategories(catList);
      setProducts(prodList);
      setPricingMap(dealerPrices);
    } catch (error) {
      setErrorMessage(getFriendlyAuthError(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isApproved]);

  useEffect(() => {
    loadDealerCatalog();
  }, [loadDealerCatalog]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !q ||
        (item.productName || '').toLowerCase().includes(q) ||
        (item.brand || '').toLowerCase().includes(q);
      return matchesCategory && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleRefreshStatus = async () => {
    setCheckingStatus(true);
    try {
      await refreshProfile();
    } catch (error) {
      Alert.alert('Refresh Failed', getFriendlyAuthError(error));
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Do you want to sign out of Califnco?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  const handleQuickBulkAdd = (product) => {
    if (!isApproved) {
      return;
    }
    const dp = pricingMap[product.productId || product.id];
    const minOrderQty = Math.max(1, Number(dp?.minOrderQty) || 1);
    const wholesalePrice = dp?.wholesalePrice ?? product.retailPrice;

    const ok = addToCart({
      product,
      unitPrice: wholesalePrice,
      minOrderQty,
      quantityToAdd: minOrderQty,
      isWholesale: true,
    });

    if (ok) {
      Alert.alert(
        'Added Bulk Order Item',
        `${minOrderQty} × ${product.productName} added at wholesale price.`,
        [
          { text: 'Continue', style: 'cancel' },
          { text: 'View Bulk Cart', onPress: () => navigation.navigate('Cart') },
        ]
      );
    }
  };

  // Pending / Rejected Dealers cannot view wholesale prices or place dealer orders.
  if (!isApproved) {
    const isRejected = dealerStatus === DEALER_STATUS.REJECTED;

    return (
      <View style={styles.screen}>
        <LinearGradient
          colors={[COLORS.primaryDark, COLORS.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.lockedHeader,
            { paddingTop: Math.max(insets.top, SPACING.md) + SPACING.sm },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerTitleGroup}>
              <Text style={styles.portalTag}>DEALER PORTAL</Text>
              <Text style={styles.greeting} numberOfLines={1}>
                {userProfile?.fullName || 'Dealer Account'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleLogout}
              style={styles.logoutBtn}
              accessibilityRole="button"
              accessibilityLabel="Log Out"
            >
              <Ionicons name="log-out-outline" size={18} color={COLORS.white} />
              <Text style={styles.logoutText}>Log Out</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <ScrollView
          contentContainerStyle={[
            styles.lockedBody,
            { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.statusCard}>
            <View
              style={[
                styles.statusIconCircle,
                isRejected ? styles.rejectedBg : styles.pendingBg,
              ]}
            >
              <Ionicons
                name={isRejected ? 'close-circle-outline' : 'time-outline'}
                size={38}
                color={isRejected ? COLORS.error : COLORS.warning}
              />
            </View>

            <Text style={styles.statusTitle}>
              {isRejected
                ? 'Dealer Application Rejected'
                : 'Dealer Approval Pending'}
            </Text>

            <Text style={styles.statusDescription}>
              {isRejected
                ? 'Your dealer account is not approved. Wholesale pricing and bulk dealer ordering remain locked. Please contact the Califnco administrator.'
                : 'Your dealer account is waiting for Admin verification. Wholesale pricing and bulk ordering are protected and locked until an administrator approves your account.'}
            </Text>

            <View style={styles.statusPillRow}>
              <Text style={styles.statusLabel}>Current Status:</Text>
              <View
                style={[
                  styles.statusBadge,
                  isRejected ? styles.rejectedBg : styles.pendingBg,
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: isRejected ? COLORS.error : '#B45309' },
                  ]}
                >
                  {dealerStatus.toUpperCase()}
                </Text>
              </View>
            </View>

            <PrimaryButton
              title="Refresh Approval Status"
              iconName="refresh-outline"
              loading={checkingStatus}
              onPress={handleRefreshStatus}
              style={styles.refreshBtn}
            />

            <PrimaryButton
              title="Log Out"
              variant="secondary"
              iconName="log-out-outline"
              onPress={handleLogout}
            />

            <NotificationStatusBanner
              notificationState={notificationState}
              onRetryEnable={requestNotificationSetup}
              compact
            />
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <LinearGradient
        colors={[COLORS.primaryDark, COLORS.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, SPACING.sm) + 8 },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerTitleGroup}>
            <Text style={styles.portalTag}>APPROVED DEALER • WHOLESALE</Text>
            <Text style={styles.greeting} numberOfLines={1}>
              {userProfile?.fullName || 'Dealer'}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => navigation.navigate('OrderHistory')}
              style={styles.cartBtn}
              accessibilityLabel="View dealer orders"
            >
              <Ionicons name="receipt-outline" size={21} color={COLORS.white} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('Cart')}
              style={styles.cartBtn}
            >
              <Ionicons name="cart-outline" size={22} color={COLORS.white} />
              {totalItems > 0 ? (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{totalItems}</Text>
                </View>
              ) : null}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleLogout}
              style={styles.logoutBtn}
              accessibilityRole="button"
              accessibilityLabel="Log Out"
            >
              <Ionicons name="log-out-outline" size={18} color={COLORS.white} />
              <Text style={styles.logoutText}>Log Out</Text>
            </TouchableOpacity>
          </View>
        </View>

        <CatalogSearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search wholesale catalog..."
        />
      </LinearGradient>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.centerText}>Loading wholesale catalog...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.productId || item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadDealerCatalog();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeader}>
              {errorMessage ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : null}

              <CategoryFilterBar
                categories={categories}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
              />

              <NotificationStatusBanner
                notificationState={notificationState}
                onRetryEnable={requestNotificationSetup}
              />

              <Text style={styles.countText}>
                Approved Dealer Pricing • {filteredProducts.length} active{' '}
                {filteredProducts.length === 1 ? 'item' : 'items'}
              </Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="cube-outline" size={36} color={COLORS.primary} />
              <Text style={styles.emptyTitle}>No Wholesale Items Found</Text>
              <Text style={styles.emptyText}>
                {products.length === 0
                  ? 'Ask the Admin to seed products in the Admin Portal.'
                  : 'Try adjusting your search or category filter.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const dp = pricingMap[item.productId || item.id] || null;
            return (
              <ProductCard
                product={item}
                dealerPricing={dp}
                onPress={() =>
                  navigation.navigate('ProductDetails', {
                    product: item,
                    dealerPricing: dp,
                  })
                }
                onAddToCart={() => handleQuickBulkAdd(item)}
              />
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
  header: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
    borderBottomLeftRadius: RADIUS.lg,
    borderBottomRightRadius: RADIUS.lg,
  },
  lockedHeader: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
    borderBottomLeftRadius: RADIUS.lg,
    borderBottomRightRadius: RADIUS.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm + 4,
  },
  headerTitleGroup: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  portalTag: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryLight,
    letterSpacing: 0.8,
  },
  greeting: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.white,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cartBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    padding: 9,
    borderRadius: RADIUS.sm + 2,
    position: 'relative',
  },
  cartBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: COLORS.primaryDark,
    fontSize: 11,
    fontWeight: '800',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    gap: 5,
  },
  logoutText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  lockedBody: {
    flexGrow: 1,
    padding: SPACING.lg,
    justifyContent: 'center',
  },
  statusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    alignItems: 'center',
    ...SHADOWS.card,
  },
  statusIconCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  pendingBg: {
    backgroundColor: '#FEF3C7',
  },
  rejectedBg: {
    backgroundColor: '#FEE2E2',
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  statusDescription: {
    fontSize: 14,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  statusPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.lg,
  },
  statusLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  refreshBtn: {
    width: '100%',
    marginBottom: SPACING.sm + 4,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerText: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  listContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.sm,
  },
  listHeader: {
    marginBottom: SPACING.sm,
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm + 4,
    marginBottom: SPACING.sm,
  },
  errorText: {
    color: COLORS.error,
    fontSize: 13,
    fontWeight: '600',
  },
  countText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#047857',
    marginTop: 4,
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.md,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 8,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});
