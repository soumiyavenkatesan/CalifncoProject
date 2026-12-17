import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import CatalogSearchBar from '../components/CatalogSearchBar';
import CategoryFilterBar from '../components/CategoryFilterBar';
import FormInput from '../components/FormInput';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import {
  getOrderStatusColors,
  getPaymentStatusDisplay,
  ORDER_TYPES,
} from '../constants/orders';
import { DEALER_STATUS } from '../constants/roles';
import {
  getServiceStatusColors,
  SERVICE_STATUS_LIST,
  SERVICE_TYPES,
} from '../constants/services';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import {
  createCategory,
  fetchAllProductsForAdmin,
  fetchCategories,
  fetchDealerPricingMap,
  fetchDealersForAdmin,
  removeCategory,
  seedCatalogIfNeeded,
  setProductActiveStatus,
  updateDealerApprovalStatus,
  updateProductStock,
} from '../services/catalogService';
import { fetchAllOrdersForAdmin } from '../services/orderService';
import { fetchAllServiceBookingsForAdmin } from '../services/serviceBookingService';
import { getFriendlyAuthError } from '../utils/authErrors';
import { formatCurrency, formatDateTime } from '../utils/formatters';

const ADMIN_TABS = [
  { id: 'products', label: 'Products' },
  { id: 'categories', label: 'Categories' },
  { id: 'dealers', label: 'Dealers' },
  { id: 'orders', label: 'Orders' },
  { id: 'services', label: 'Services' },
];

export default function AdminDashboard({ navigation }) {
  const insets = useSafeAreaInsets();
  const { userProfile, logout } = useAuth();

  const [activeTab, setActiveTab] = useState('products');
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pricingMap, setPricingMap] = useState({});
  const [dealers, setDealers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderTypeFilter, setOrderTypeFilter] = useState('all');
  const [serviceBookings, setServiceBookings] = useState([]);
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceTypeFilter, setServiceTypeFilter] = useState('All');
  const [serviceStatusFilter, setServiceStatusFilter] = useState('All');

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // New Category Form
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  const loadAdminData = useCallback(async () => {
    try {
      const [catList, prodList, priceMap, dealerList, orderList, serviceList] =
        await Promise.all([
          fetchCategories(),
          fetchAllProductsForAdmin(),
          fetchDealerPricingMap(),
          fetchDealersForAdmin(),
          fetchAllOrdersForAdmin(),
          fetchAllServiceBookingsForAdmin(),
        ]);
      setCategories(catList);
      setProducts(prodList);
      setPricingMap(priceMap);
      setDealers(dealerList);
      setOrders(orderList);
      setServiceBookings(serviceList);
    } catch (error) {
      Alert.alert('Load Error', getFriendlyAuthError(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAdminData();
    }, [loadAdminData])
  );

  const stats = useMemo(() => {
    const activeCount = products.filter((p) => p.isActive).length;
    const inactiveCount = products.length - activeCount;
    const pendingDealers = dealers.filter(
      (d) => (d.dealerStatus || DEALER_STATUS.PENDING) === DEALER_STATUS.PENDING
    ).length;
    const pendingOrders = orders.filter(
      (o) => (o.orderStatus || 'Pending') === 'Pending'
    ).length;
    const pendingServices = serviceBookings.filter(
      (s) => (s.status || 'Pending') === 'Pending'
    ).length;
    return {
      total: products.length,
      activeCount,
      inactiveCount,
      pendingDealers,
      pendingOrders,
      pendingServices,
    };
  }, [products, dealers, orders, serviceBookings]);

  const filteredServiceBookings = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return serviceBookings.filter((item) => {
      const matchesSearch =
        !q ||
        (item.bookingId || '').toLowerCase().includes(q) ||
        (item.customerName || '').toLowerCase().includes(q);
      const matchesType =
        serviceTypeFilter === 'All' || item.serviceType === serviceTypeFilter;
      const matchesStatus =
        serviceStatusFilter === 'All' || item.status === serviceStatusFilter;
      return matchesSearch && matchesType && matchesStatus;
    });
  }, [serviceBookings, serviceSearch, serviceTypeFilter, serviceStatusFilter]);

  const filteredOrders = useMemo(() => {
    if (orderTypeFilter === 'all') {
      return orders;
    }
    return orders.filter((o) => o.orderType === orderTypeFilter);
  }, [orders, orderTypeFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCat =
        selectedCategory === 'All' || item.category === selectedCategory;
      const matchesSearch =
        !q ||
        (item.productName || '').toLowerCase().includes(q) ||
        (item.brand || '').toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      const res = await seedCatalogIfNeeded();
      await loadAdminData();
      if (res.alreadySeeded) {
        Alert.alert(
          'Already Seeded',
          'All 5 categories, 52 sample products, and dealer pricing records already exist. No duplicates were created.'
        );
      } else {
        Alert.alert(
          'Catalog Seeded',
          `Added ${res.addedCategories} categories, ${res.addedProducts} products, and ${res.addedPricing} dealer pricing entries.`
        );
      }
    } catch (error) {
      Alert.alert('Seeding Failed', getFriendlyAuthError(error));
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleActive = async (product) => {
    const id = product.productId || product.id;
    const nextState = !product.isActive;
    try {
      setProducts((prev) =>
        prev.map((p) =>
          (p.productId || p.id) === id ? { ...p, isActive: nextState } : p
        )
      );
      await setProductActiveStatus(id, nextState);
    } catch (error) {
      loadAdminData();
      Alert.alert('Update Failed', getFriendlyAuthError(error));
    }
  };

  const handleAdjustStock = async (product, delta) => {
    const id = product.productId || product.id;
    const nextStock = Math.max(0, (Number(product.stockQuantity) || 0) + delta);
    try {
      setProducts((prev) =>
        prev.map((p) =>
          (p.productId || p.id) === id ? { ...p, stockQuantity: nextStock } : p
        )
      );
      await updateProductStock(id, nextStock);
    } catch (error) {
      loadAdminData();
      Alert.alert('Stock Update Failed', getFriendlyAuthError(error));
    }
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) {
      Alert.alert('Validation', 'Please enter a category name.');
      return;
    }
    setAddingCat(true);
    try {
      await createCategory({ name: newCatName, description: newCatDesc });
      setNewCatName('');
      setNewCatDesc('');
      await loadAdminData();
    } catch (error) {
      Alert.alert('Error', getFriendlyAuthError(error));
    } finally {
      setAddingCat(false);
    }
  };

  const handleDeleteCategory = (cat) => {
    const catId = cat.categoryId || cat.id;
    const usedCount = products.filter((p) => p.category === cat.name).length;
    Alert.alert(
      'Delete Category',
      usedCount > 0
        ? `"${cat.name}" currently has ${usedCount} products. Delete category anyway?`
        : `Delete "${cat.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeCategory(catId);
              await loadAdminData();
            } catch (error) {
              Alert.alert('Delete Failed', getFriendlyAuthError(error));
            }
          },
        },
      ]
    );
  };

  const handleDealerDecision = async (dealer, nextStatus) => {
    const uid = dealer.uid || dealer.id;
    try {
      await updateDealerApprovalStatus(uid, nextStatus);
      setDealers((prev) =>
        prev.map((d) =>
          (d.uid || d.id) === uid ? { ...d, dealerStatus: nextStatus } : d
        )
      );
    } catch (error) {
      Alert.alert('Update Failed', getFriendlyAuthError(error));
    }
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Do you want to sign out of Admin Portal?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <View style={styles.screen}>
      {/* Admin Header */}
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
            <Text style={styles.portalTag}>ADMIN CATALOG CONSOLE</Text>
            <Text style={styles.greeting} numberOfLines={1}>
              {userProfile?.fullName || 'Califnco Admin'}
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

        {/* Sub-Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabBar}
        >
          {ADMIN_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const badgeCount =
              tab.id === 'dealers' && stats.pendingDealers > 0
                ? stats.pendingDealers
                : tab.id === 'orders' && stats.pendingOrders > 0
                ? stats.pendingOrders
                : tab.id === 'services' && stats.pendingServices > 0
                ? stats.pendingServices
                : null;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={[styles.tabItem, active && styles.tabItemActive]}
              >
                <Text
                  style={[styles.tabText, active && styles.tabTextActive]}
                >
                  {tab.label}
                  {badgeCount ? ` (${badgeCount})` : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </LinearGradient>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.centerText}>Loading Admin Console...</Text>
        </View>
      ) : activeTab === 'products' ? (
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
                loadAdminData();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeader}>
              {/* Stats Strip */}
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statNum}>{stats.total}</Text>
                  <Text style={styles.statLabel}>Total</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statNum, { color: COLORS.success }]}>
                    {stats.activeCount}
                  </Text>
                  <Text style={styles.statLabel}>Active</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={[styles.statNum, { color: COLORS.warning }]}>
                    {stats.inactiveCount}
                  </Text>
                  <Text style={styles.statLabel}>Inactive</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statNum}>{categories.length}</Text>
                  <Text style={styles.statLabel}>Categories</Text>
                </View>
              </View>

              {/* Seed + Add Actions */}
              <View style={styles.adminActionRow}>
                <View style={styles.halfBtn}>
                  <PrimaryButton
                    title="Seed 52 Products"
                    variant="secondary"
                    iconName="cloud-upload-outline"
                    loading={seeding}
                    onPress={handleSeedCatalog}
                  />
                </View>
                <View style={styles.halfBtn}>
                  <PrimaryButton
                    title="Add Product"
                    iconName="add-circle-outline"
                    onPress={() =>
                      navigation.navigate('AdminProductForm', { categories })
                    }
                  />
                </View>
              </View>

              <CatalogSearchBar
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search all products..."
              />

              <CategoryFilterBar
                categories={categories}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
              />
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No Products Yet</Text>
              <Text style={styles.emptyText}>
                Tap "Seed 52 Products" above to populate the Califnco catalog
                into Cloud Firestore without duplicates.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const id = item.productId || item.id;
            const dp = pricingMap[id];
            return (
              <View style={styles.adminProdCard}>
                <View style={styles.prodTopRow}>
                  <Image
                    source={{ uri: item.imageUrl }}
                    style={styles.thumb}
                    resizeMode="cover"
                  />
                  <View style={styles.prodMeta}>
                    <Text style={styles.prodCat}>{item.category}</Text>
                    <Text style={styles.prodName} numberOfLines={2}>
                      {item.productName}
                    </Text>
                    <Text style={styles.prodPrice}>
                      Retail: {formatCurrency(item.retailPrice)}
                      {dp
                        ? `  •  Wholesale: ${formatCurrency(dp.wholesalePrice)}`
                        : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.prodControlsRow}>
                  <View style={styles.stockControl}>
                    <Text style={styles.controlLabel}>Stock:</Text>
                    <TouchableOpacity
                      onPress={() => handleAdjustStock(item, -1)}
                      style={styles.miniBtn}
                    >
                      <Ionicons name="remove" size={15} color={COLORS.primaryDark} />
                    </TouchableOpacity>
                    <Text style={styles.stockCount}>{item.stockQuantity}</Text>
                    <TouchableOpacity
                      onPress={() => handleAdjustStock(item, 1)}
                      style={styles.miniBtn}
                    >
                      <Ionicons name="add" size={15} color={COLORS.primaryDark} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.activeToggle}>
                    <Text style={styles.controlLabel}>
                      {item.isActive ? 'Active' : 'Hidden'}
                    </Text>
                    <Switch
                      value={Boolean(item.isActive)}
                      onValueChange={() => handleToggleActive(item)}
                      trackColor={{ false: '#CBD5E1', true: COLORS.primary }}
                    />
                  </View>

                  <TouchableOpacity
                    onPress={() =>
                      navigation.navigate('AdminProductForm', {
                        product: item,
                        dealerPricing: dp || null,
                        categories,
                      })
                    }
                    style={styles.editBtn}
                  >
                    <Ionicons name="create-outline" size={16} color={COLORS.white} />
                    <Text style={styles.editBtnText}>Edit</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      ) : activeTab === 'categories' ? (
        <FlatList
          data={categories}
          keyExtractor={(item) => item.categoryId || item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
          ]}
          ListHeaderComponent={
            <View style={styles.catFormCard}>
              <Text style={styles.sectionTitle}>Add Product Category</Text>
              <FormInput
                label="Category Name"
                value={newCatName}
                onChangeText={setNewCatName}
                placeholder="e.g., Commercial Plants"
                iconName="folder-outline"
              />
              <FormInput
                label="Description"
                value={newCatDesc}
                onChangeText={setNewCatDesc}
                placeholder="Short category description"
                iconName="text-outline"
              />
              <PrimaryButton
                title="Add Category"
                iconName="add-circle-outline"
                loading={addingCat}
                onPress={handleAddCategory}
              />
              <Text style={[styles.sectionTitle, { marginTop: SPACING.lg }]}>
                Existing Categories ({categories.length})
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const count = products.filter((p) => p.category === item.name).length;
            return (
              <View style={styles.catListCard}>
                <View style={styles.catListInfo}>
                  <Text style={styles.catListTitle}>{item.name}</Text>
                  <Text style={styles.catListSub}>
                    {count} {count === 1 ? 'product' : 'products'}
                    {item.description ? ` • ${item.description}` : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => handleDeleteCategory(item)}
                  style={styles.deleteIconBtn}
                >
                  <Ionicons name="trash-outline" size={19} color={COLORS.error} />
                </TouchableOpacity>
              </View>
            );
          }}
        />
      ) : activeTab === 'dealers' ? (
        <FlatList
          data={dealers}
          keyExtractor={(item) => item.uid || item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadAdminData();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            <Text style={styles.dealerIntro}>
              Only dealers marked APPROVED can access wholesale prices in
              `dealerPricing`.
            </Text>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No Registered Dealers</Text>
              <Text style={styles.emptyText}>
                Register a Dealer account in the app to test pending and approved
                dealer workflows.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const status = item.dealerStatus || DEALER_STATUS.PENDING;
            const isApproved = status === DEALER_STATUS.APPROVED;
            const isRejected = status === DEALER_STATUS.REJECTED;

            return (
              <View style={styles.dealerCard}>
                <View style={styles.dealerTopRow}>
                  <View style={styles.dealerInfo}>
                    <Text style={styles.dealerName}>{item.fullName}</Text>
                    <Text style={styles.dealerMeta}>{item.email}</Text>
                    <Text style={styles.dealerMeta}>{item.phone}</Text>
                  </View>

                  <View
                    style={[
                      styles.dealerBadge,
                      isApproved
                        ? styles.approvedBadge
                        : isRejected
                        ? styles.rejectedBadge
                        : styles.pendingBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dealerBadgeText,
                        {
                          color: isApproved
                            ? '#065F46'
                            : isRejected
                            ? COLORS.error
                            : '#B45309',
                        },
                      ]}
                    >
                      {status.toUpperCase()}
                    </Text>
                  </View>
                </View>

                <View style={styles.dealerActions}>
                  <TouchableOpacity
                    onPress={() =>
                      handleDealerDecision(item, DEALER_STATUS.APPROVED)
                    }
                    disabled={isApproved}
                    style={[
                      styles.approveBtn,
                      isApproved && styles.disabledDecision,
                    ]}
                  >
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={16}
                      color={COLORS.white}
                    />
                    <Text style={styles.decisionText}>Approve</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() =>
                      handleDealerDecision(item, DEALER_STATUS.REJECTED)
                    }
                    disabled={isRejected}
                    style={[
                      styles.rejectBtn,
                      isRejected && styles.disabledDecision,
                    ]}
                  >
                    <Ionicons
                      name="close-circle-outline"
                      size={16}
                      color={COLORS.white}
                    />
                    <Text style={styles.decisionText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      ) : activeTab === 'orders' ? (
        <FlatList
          data={filteredOrders}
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
                loadAdminData();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.orderFilterSection}>
              <View style={styles.orderFilterRow}>
                {[
                  { id: 'all', label: `All (${orders.length})` },
                  {
                    id: ORDER_TYPES.CUSTOMER,
                    label: `Customer (${orders.filter((o) => o.orderType === ORDER_TYPES.CUSTOMER).length})`,
                  },
                  {
                    id: ORDER_TYPES.DEALER,
                    label: `Dealer (${orders.filter((o) => o.orderType === ORDER_TYPES.DEALER).length})`,
                  },
                ].map((opt) => {
                  const selected = orderTypeFilter === opt.id;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => setOrderTypeFilter(opt.id)}
                      style={[
                        styles.orderFilterPill,
                        selected
                          ? styles.orderFilterPillActive
                          : styles.orderFilterPillIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.orderFilterText,
                          selected && styles.orderFilterTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No Orders Found</Text>
              <Text style={styles.emptyText}>
                Customer and Dealer orders placed from checkout will appear here
                for fulfilment updates.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const statusColors = getOrderStatusColors(item.orderStatus);
            const paymentDisplay = getPaymentStatusDisplay(item.paymentStatus);
            const isDealerOrder = item.orderType === ORDER_TYPES.DEALER;

            return (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() =>
                  navigation.navigate('OrderDetails', {
                    order: item,
                    isAdminView: true,
                  })
                }
                style={styles.adminOrderCard}
              >
                <View style={styles.dealerTopRow}>
                  <View style={styles.dealerInfo}>
                    <Text style={styles.orderIdLabel}>{item.orderId}</Text>
                    <Text style={styles.dealerName}>{item.buyerName}</Text>
                    <Text style={styles.dealerMeta}>
                      {formatDateTime(item.createdAt)} • {item.itemCount || 0}{' '}
                      units
                    </Text>
                  </View>

                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <View
                      style={[
                        styles.dealerBadge,
                        {
                          backgroundColor: isDealerOrder
                            ? '#EDE9FE'
                            : COLORS.primaryLight,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dealerBadgeText,
                          {
                            color: isDealerOrder
                              ? '#5B21B6'
                              : COLORS.primaryDark,
                          },
                        ]}
                      >
                        {isDealerOrder ? 'DEALER' : 'CUSTOMER'}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.dealerBadge,
                        { backgroundColor: statusColors.bg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dealerBadgeText,
                          { color: statusColors.text },
                        ]}
                      >
                        {(item.orderStatus || 'Pending').toUpperCase()}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.adminOrderFooter}>
                  <View>
                    <Text style={styles.adminOrderTotal}>
                      {formatCurrency(item.totalAmount)}
                    </Text>
                    {item.razorpayPaymentId ? (
                      <Text style={styles.dealerMeta}>
                        Payment ID: {item.razorpayPaymentId}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.dealerBadge,
                      { backgroundColor: paymentDisplay.bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dealerBadgeText,
                        { color: paymentDisplay.text },
                      ]}
                    >
                      {paymentDisplay.label}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      ) : (
        <FlatList
          data={filteredServiceBookings}
          keyExtractor={(item) => item.bookingId || item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadAdminData();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.orderFilterSection}>
              <CatalogSearchBar
                value={serviceSearch}
                onChangeText={setServiceSearch}
                placeholder="Search by Booking ID or customer name..."
              />

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}
              >
                {['All', ...SERVICE_TYPES].map((typeOpt) => {
                  const selected = serviceTypeFilter === typeOpt;
                  return (
                    <TouchableOpacity
                      key={typeOpt}
                      onPress={() => setServiceTypeFilter(typeOpt)}
                      style={[
                        styles.filterChip,
                        selected
                          ? styles.orderFilterPillActive
                          : styles.orderFilterPillIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.orderFilterText,
                          selected && styles.orderFilterTextActive,
                        ]}
                      >
                        {typeOpt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRow}
              >
                {['All', ...SERVICE_STATUS_LIST].map((statusOpt) => {
                  const selected = serviceStatusFilter === statusOpt;
                  return (
                    <TouchableOpacity
                      key={statusOpt}
                      onPress={() => setServiceStatusFilter(statusOpt)}
                      style={[
                        styles.filterChip,
                        selected
                          ? styles.orderFilterPillActive
                          : styles.orderFilterPillIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.orderFilterText,
                          selected && styles.orderFilterTextActive,
                        ]}
                      >
                        {statusOpt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.dealerMeta}>
                Showing {filteredServiceBookings.length} service{' '}
                {filteredServiceBookings.length === 1 ? 'request' : 'requests'}
              </Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No Service Requests Found</Text>
              <Text style={styles.emptyText}>
                Customer service bookings will appear here for technician
                assignment and status updates.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const statusColors = getServiceStatusColors(item.status);
            return (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() =>
                  navigation.navigate('ServiceDetails', {
                    booking: item,
                    isAdminView: true,
                  })
                }
                style={styles.adminOrderCard}
              >
                <View style={styles.dealerTopRow}>
                  <View style={styles.dealerInfo}>
                    <Text style={styles.orderIdLabel}>{item.bookingId}</Text>
                    <Text style={styles.dealerName}>{item.serviceType}</Text>
                    <Text style={styles.dealerMeta}>
                      {item.customerName} • {item.phoneNumber}
                    </Text>
                    <Text style={styles.dealerMeta}>
                      {item.serviceDate} • {item.timeSlot}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.dealerBadge,
                      { backgroundColor: statusColors.bg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dealerBadgeText,
                        { color: statusColors.text },
                      ]}
                    >
                      {(item.status || 'Pending').toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text style={styles.serviceAddressLine} numberOfLines={1}>
                  {item.serviceAddress}
                </Text>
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
    marginBottom: SPACING.md,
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
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    gap: 5,
  },
  logoutText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: RADIUS.md,
    padding: 4,
    gap: 4,
    minWidth: '100%',
  },
  tabItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm + 2,
    alignItems: 'center',
  },
  tabItemActive: {
    backgroundColor: COLORS.white,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primaryLight,
  },
  tabTextActive: {
    color: COLORS.primaryDark,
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
  listHeader: {
    marginBottom: SPACING.sm,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: SPACING.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statNum: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  adminActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: SPACING.md,
  },
  halfBtn: {
    flex: 1,
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  adminProdCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm + 4,
    ...SHADOWS.card,
  },
  prodTopRow: {
    flexDirection: 'row',
    marginBottom: SPACING.sm + 2,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primaryLight,
    marginRight: SPACING.md,
  },
  prodMeta: {
    flex: 1,
  },
  prodCat: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
  },
  prodName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginVertical: 2,
  },
  prodPrice: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  prodControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
    gap: 8,
  },
  stockControl: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  controlLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  miniBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stockCount: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    minWidth: 24,
    textAlign: 'center',
  },
  activeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADIUS.sm,
    gap: 4,
  },
  editBtnText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '700',
  },
  catFormCard: {
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm + 2,
  },
  catListCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm + 2,
  },
  catListInfo: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  catListTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  catListSub: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  deleteIconBtn: {
    padding: 8,
  },
  dealerIntro: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  dealerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm + 4,
    ...SHADOWS.card,
  },
  dealerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  dealerInfo: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  dealerName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  dealerMeta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  dealerBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  approvedBadge: {
    backgroundColor: '#ECFDF5',
  },
  pendingBadge: {
    backgroundColor: '#FEF3C7',
  },
  rejectedBadge: {
    backgroundColor: '#FEE2E2',
  },
  dealerBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  dealerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  approveBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.success,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    gap: 6,
  },
  rejectBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.error,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    gap: 6,
  },
  disabledDecision: {
    opacity: 0.45,
  },
  decisionText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  orderFilterSection: {
    marginBottom: SPACING.md,
  },
  orderFilterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  orderFilterPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  orderFilterPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  orderFilterPillIdle: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  orderFilterText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  orderFilterTextActive: {
    color: COLORS.white,
  },
  adminOrderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.sm + 4,
    ...SHADOWS.card,
  },
  orderIdLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.primary,
    marginBottom: 2,
  },
  adminOrderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm + 2,
  },
  adminOrderTotal: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  filterChipsRow: {
    gap: 8,
    paddingTop: SPACING.sm + 2,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  serviceAddressLine: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
  },
});
