import React, { useCallback, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import FormInput from '../components/FormInput';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { isTrustedAdmin } from '../constants/roles';
import {
  getServiceStatusColors,
  SERVICE_STATUS_LIST,
} from '../constants/services';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import {
  fetchServiceBookingById,
  updateServiceBookingAsAdmin,
} from '../services/serviceBookingService';
import { getFriendlyAuthError } from '../utils/authErrors';
import { formatDateTime } from '../utils/formatters';

export default function ServiceDetailsScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const { user, userProfile } = useAuth();
  const { booking: initialBooking, isAdminView = false } = route.params;

  const [booking, setBooking] = useState(initialBooking);
  const [selectedStatus, setSelectedStatus] = useState(
    initialBooking.status || 'Pending'
  );
  const [internalNote, setInternalNote] = useState(
    initialBooking.internalNote || ''
  );
  const [saving, setSaving] = useState(false);

  const canManage = isAdminView && isTrustedAdmin(user?.uid, userProfile);
  const statusStyle = getServiceStatusColors(booking.status);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      fetchServiceBookingById(initialBooking.bookingId)
        .then((latest) => {
          if (active && latest) {
            setBooking(latest);
            setSelectedStatus(latest.status || 'Pending');
            setInternalNote(latest.internalNote || '');
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [initialBooking.bookingId])
  );

  const handleSaveAdminUpdate = async () => {
    if (!canManage || saving) {
      return;
    }

    setSaving(true);
    try {
      await updateServiceBookingAsAdmin({
        bookingId: booking.bookingId,
        status: selectedStatus,
        internalNote,
      });

      setBooking((prev) => ({
        ...prev,
        status: selectedStatus,
        internalNote: internalNote.trim(),
        updatedAt: new Date(),
      }));

      Alert.alert(
        'Updated',
        `Service booking ${booking.bookingId} updated to "${selectedStatus}".`
      );
    } catch (error) {
      Alert.alert('Update Failed', getFriendlyAuthError(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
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
        <Text style={styles.topBarTitle}>Service Details</Text>
        <View style={styles.iconPlaceholder} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + 12 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Booking Header Card */}
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.bookingId}>{booking.bookingId}</Text>
              <Text style={styles.serviceType}>{booking.serviceType}</Text>
            </View>
            <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
              <Text style={[styles.badgeText, { color: statusStyle.text }]}>
                {booking.status || 'Pending'}
              </Text>
            </View>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Created</Text>
            <Text style={styles.metaValue}>
              {formatDateTime(booking.createdAt)}
            </Text>
          </View>

          <View style={[styles.metaRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.metaLabel}>Last Updated</Text>
            <Text style={styles.metaValue}>
              {formatDateTime(booking.updatedAt)}
            </Text>
          </View>
        </View>

        {/* Admin Status & Internal Note Controls */}
        {canManage ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Manage Service Request</Text>
            <Text style={styles.hint}>
              Select a status and optionally add an internal technician/service
              note.
            </Text>

            <View style={styles.statusGrid}>
              {SERVICE_STATUS_LIST.map((option) => {
                const selected = selectedStatus === option;
                return (
                  <TouchableOpacity
                    key={option}
                    onPress={() => setSelectedStatus(option)}
                    style={[
                      styles.statusChip,
                      selected ? styles.chipSelected : styles.chipIdle,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <FormInput
              label="Internal Service Note (Admin Only)"
              value={internalNote}
              onChangeText={setInternalNote}
              placeholder="Technician assigned, call summary, parts required..."
              iconName="document-text-outline"
              returnKeyType="done"
            />

            <PrimaryButton
              title="Save Service Update"
              iconName="checkmark-circle-outline"
              loading={saving}
              onPress={handleSaveAdminUpdate}
            />
          </View>
        ) : null}

        {/* Schedule & Customer Contact */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Schedule & Contact</Text>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Customer</Text>
            <Text style={styles.metaValue}>{booking.customerName}</Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Phone</Text>
            <Text style={styles.metaValue}>{booking.phoneNumber}</Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Preferred Date</Text>
            <Text style={styles.metaValue}>{booking.serviceDate}</Text>
          </View>

          <View style={[styles.metaRow, { borderBottomWidth: 0 }]}>
            <Text style={styles.metaLabel}>Time Slot</Text>
            <Text style={styles.metaValue}>{booking.timeSlot}</Text>
          </View>

          {isAdminView ? (
            <Text style={styles.uidMeta}>Customer UID: {booking.customerId}</Text>
          ) : null}
        </View>

        {/* Address & Issue */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Service Address</Text>
          <Text style={styles.bodyText}>{booking.serviceAddress}</Text>

          <Text style={[styles.cardTitle, { marginTop: SPACING.md }]}>
            Problem Description
          </Text>
          <Text style={styles.bodyText}>{booking.issueDescription}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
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
    marginBottom: SPACING.sm,
    gap: 8,
  },
  bookingId: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
  },
  serviceType: {
    fontSize: 17.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  metaLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  metaValue: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'right',
    flex: 1,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
  },
  hint: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm + 4,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: SPACING.md,
  },
  statusChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm + 2,
    borderWidth: 1.5,
  },
  chipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipIdle: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  chipText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  chipTextSelected: {
    color: COLORS.white,
  },
  uidMeta: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginTop: 8,
  },
  bodyText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
});
