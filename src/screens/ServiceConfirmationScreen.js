import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { getServiceStatusColors } from '../constants/services';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';

export default function ServiceConfirmationScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { booking } = route.params;
  const statusStyle = getServiceStatusColors(booking.status);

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

        <Text style={styles.heading}>Service Booking Confirmed!</Text>
        <Text style={styles.subheading}>
          Your Califnco service request has been saved. Our support team will
          assign a certified technician shortly.
        </Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.label}>Booking ID</Text>
            <Text style={styles.bookingId}>{booking.bookingId}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Service Type</Text>
            <Text style={styles.value}>{booking.serviceType}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Status</Text>
            <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
              <Text style={[styles.badgeText, { color: statusStyle.text }]}>
                {booking.status || 'Pending'}
              </Text>
            </View>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Preferred Date</Text>
            <Text style={styles.value}>{booking.serviceDate}</Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>Time Slot</Text>
            <Text style={styles.value}>{booking.timeSlot}</Text>
          </View>

          <View style={[styles.row, styles.lastRow]}>
            <Text style={styles.label}>Customer</Text>
            <Text style={styles.value}>
              {booking.customerName} • {booking.phoneNumber}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.blockHeading}>Service Address</Text>
          <Text style={styles.blockText}>{booking.serviceAddress}</Text>
          <Text style={[styles.blockHeading, { marginTop: SPACING.md }]}>
            Problem Description
          </Text>
          <Text style={styles.blockText}>{booking.issueDescription}</Text>
        </View>

        <PrimaryButton
          title="View My Services"
          iconName="construct-outline"
          onPress={() => navigation.replace('MyServices')}
          style={styles.primaryBtn}
        />

        <PrimaryButton
          title="Back to Store"
          variant="secondary"
          iconName="water-outline"
          onPress={() => navigation.popToTop()}
          style={styles.secondaryBtn}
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
    fontSize: 23,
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
    maxWidth: 330,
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
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  lastRow: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  bookingId: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.primary,
  },
  value: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: 'right',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  blockHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  blockText: {
    fontSize: 13.5,
    lineHeight: 19,
    color: COLORS.textSecondary,
  },
  primaryBtn: {
    width: '100%',
    marginBottom: SPACING.sm + 4,
  },
  secondaryBtn: {
    width: '100%',
  },
});
