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
import { getServiceStatusColors } from '../constants/services';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import { fetchServiceBookingsForCustomer } from '../services/serviceBookingService';
import { getFriendlyAuthError } from '../utils/authErrors';
import { formatDateTime } from '../utils/formatters';

export default function MyServicesScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const loadBookings = useCallback(async () => {
    if (!user?.uid) {
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      setErrorMessage('');
      const list = await fetchServiceBookingsForCustomer(user.uid);
      setBookings(list);
    } catch (error) {
      setErrorMessage(getFriendlyAuthError(error));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.uid]);

  useFocusEffect(
    useCallback(() => {
      loadBookings();
    }, [loadBookings])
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
        <Text style={styles.topBarTitle}>My Services</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('ServiceBooking')}
          style={styles.iconBtn}
          accessibilityLabel="Book a new service"
        >
          <Ionicons name="add-circle-outline" size={23} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.centerText}>Loading your service bookings...</Text>
        </View>
      ) : (
        <FlatList
          data={bookings}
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
                loadBookings();
              }}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            <>
              {errorMessage ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : null}

              <PrimaryButton
                title="Book New Purifier Service"
                iconName="construct-outline"
                onPress={() => navigation.navigate('ServiceBooking')}
                style={styles.bookBtn}
              />
            </>
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="construct-outline"
                  size={38}
                  color={COLORS.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>No Service Bookings Yet</Text>
              <Text style={styles.emptySubtitle}>
                Need installation, filter replacement, or repair? Book a
                certified Califnco technician anytime.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const statusStyle = getServiceStatusColors(item.status);
            return (
              <TouchableOpacity
                activeOpacity={0.86}
                onPress={() =>
                  navigation.navigate('ServiceDetails', {
                    booking: item,
                    isAdminView: false,
                  })
                }
                style={styles.bookingCard}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.bookingId}>{item.bookingId}</Text>
                    <Text style={styles.serviceType}>{item.serviceType}</Text>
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
                      {item.status || 'Pending'}
                    </Text>
                  </View>
                </View>

                <View style={styles.detailLine}>
                  <Ionicons
                    name="calendar-outline"
                    size={15}
                    color={COLORS.primary}
                  />
                  <Text style={styles.detailText}>
                    {item.serviceDate} • {item.timeSlot}
                  </Text>
                </View>

                <View style={styles.detailLine}>
                  <Ionicons
                    name="location-outline"
                    size={15}
                    color={COLORS.primary}
                  />
                  <Text style={styles.detailText} numberOfLines={1}>
                    {item.serviceAddress}
                  </Text>
                </View>

                <View style={styles.cardFooter}>
                  <Text style={styles.createdText}>
                    Requested: {formatDateTime(item.createdAt)}
                  </Text>
                  <View style={styles.viewDetailsRow}>
                    <Text style={styles.viewDetailsText}>Details</Text>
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
  bookBtn: {
    marginBottom: SPACING.md,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    alignItems: 'center',
    marginTop: SPACING.md,
    ...SHADOWS.card,
  },
  emptyIconCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  bookingCard: {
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
  bookingId: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  serviceType: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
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
  detailLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  detailText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 9,
    marginTop: 5,
  },
  createdText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  viewDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  viewDetailsText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
