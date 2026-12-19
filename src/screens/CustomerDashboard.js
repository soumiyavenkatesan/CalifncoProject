import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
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
import ProductCard from '../components/ProductCard';
import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { fetchActiveProducts, fetchCategories } from '../services/catalogService';
import { getFriendlyAuthError } from '../utils/authErrors';

export default function CustomerDashboard({ navigation }) {
  const insets = useSafeAreaInsets();
  const { userProfile, notificationState, requestNotificationSetup, logout } =
    useAuth();
  const { totalItems, addToCart } = useCart();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadCatalog = useCallback(async () => {
    try {
      setErrorMessage('');
      const [catList, prodList] = await Promise.all([
        fetchCategories(),
        fetchActiveProducts(),
      ]);
      setCategories(catList);
      setProducts(prodList);
    } catch (error) {
      setErrorMessage(getFriendlyAuthError(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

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

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Do you want to sign out of Califnco?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  const handleQuickAdd = (product) => {
    const ok = addToCart({
      product,
      unitPrice: product.retailPrice,
      minOrderQty: 1,
      quantityToAdd: 1,
      isWholesale: false,
    });
    if (ok) {
      Alert.alert(
        'Added to Cart',
        `${product.productName} was added to your cart.`,
        [
          { text: 'Keep Shopping', style: 'cancel' },
          { text: 'Open Cart', onPress: () => navigation.navigate('Cart') },
        ]
      );
    }
  };

  return (
    <View style={styles.screen}>
      {/* Califnco Customer Header */}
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
            <Text style={styles.portalTag}>CUSTOMER STORE</Text>
            <Text style={styles.greeting} numberOfLines={1}>
              Hi, {userProfile?.fullName || 'Customer'}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              onPress={() => navigation.navigate('OrderHistory')}
              style={styles.cartBtn}
              accessibilityLabel="View my orders"
            >
              <Ionicons name="receipt-outline" size={21} color={COLORS.white} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => navigation.navigate('Cart')}
              style={styles.cartBtn}
              accessibilityLabel="Open shopping cart"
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
          placeholder="Search water purifiers, filters, pumps..."
        />
      </LinearGradient>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.centerText}>Loading Califnco catalog...</Text>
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
                loadCatalog();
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

              {/* Stage 5: Customer Service Section */}
              <View style={styles.serviceBanner}>
                <View style={styles.serviceBannerTop}>
                  <View style={styles.serviceIconCircle}>
                    <Ionicons
                      name="construct-outline"
                      size={20}
                      color={COLORS.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.serviceBannerTitle}>
                      Need Installation, Repair or Filter Service?
                    </Text>
                    <Text style={styles.serviceBannerSub}>
                      Schedule a certified Califnco technician visit.
                    </Text>
                  </View>
                </View>

                <View style={styles.serviceActionRow}>
                  <TouchableOpacity
                    onPress={() => navigation.navigate('ServiceBooking')}
                    activeOpacity={0.84}
                    style={styles.servicePrimaryBtn}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={16}
                      color={COLORS.white}
                    />
                    <Text style={styles.servicePrimaryText}>Book Service</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => navigation.navigate('MyServices')}
                    activeOpacity={0.84}
                    style={styles.serviceSecondaryBtn}
                  >
                    <Ionicons
                      name="list-outline"
                      size={16}
                      color={COLORS.primary}
                    />
                    <Text style={styles.serviceSecondaryText}>My Services</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <NotificationStatusBanner
                notificationState={notificationState}
                onRetryEnable={requestNotificationSetup}
              />

              <Text style={styles.countText}>
                Showing {filteredProducts.length} active{' '}
                {filteredProducts.length === 1 ? 'product' : 'products'}
              </Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name="water-outline"
                size={36}
                color={COLORS.primary}
              />
              <Text style={styles.emptyTitle}>No Products Found</Text>
              <Text style={styles.emptyText}>
                {products.length === 0
                  ? 'Ask the Admin to seed the product catalog from the Admin Portal.'
                  : 'Try clearing your search or selecting a different category.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              onPress={() =>
                navigation.navigate('ProductDetails', { product: item })
              }
              onAddToCart={() => handleQuickAdd(item)}
            />
          )}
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
    color: COLORS.textMuted,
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
    lineHeight: 19,
  },
  serviceBanner: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    padding: SPACING.md,
    marginTop: SPACING.xs,
    marginBottom: SPACING.sm + 2,
    ...SHADOWS.card,
  },
  serviceBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: SPACING.sm + 4,
  },
  serviceIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serviceBannerTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  serviceBannerSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  serviceActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  servicePrimaryBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: RADIUS.sm + 2,
    gap: 6,
  },
  servicePrimaryText: {
    color: COLORS.white,
    fontSize: 13.5,
    fontWeight: '700',
  },
  serviceSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 10,
    borderRadius: RADIUS.sm + 2,
    gap: 6,
  },
  serviceSecondaryText: {
    color: COLORS.primaryDark,
    fontSize: 13.5,
    fontWeight: '700',
  },
});
