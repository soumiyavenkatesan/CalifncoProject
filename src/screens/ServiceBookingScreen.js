import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import FormInput from '../components/FormInput';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import {
  getUpcomingServiceDates,
  SERVICE_TIME_SLOTS,
  SERVICE_TYPES,
} from '../constants/services';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import {
  createServiceBooking,
  generateBookingId,
} from '../services/serviceBookingService';
import { getFriendlyAuthError } from '../utils/authErrors';
import {
  validateFullName,
  validateFutureOrTodayDate,
  validatePhone,
  validateRequiredText,
} from '../utils/validation';

export default function ServiceBookingScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { userProfile } = useAuth();

  const upcomingDates = useMemo(() => getUpcomingServiceDates(14), []);

  const [customerName, setCustomerName] = useState(
    userProfile?.fullName || ''
  );
  const [phoneNumber, setPhoneNumber] = useState(userProfile?.phone || '');
  const [serviceType, setServiceType] = useState(SERVICE_TYPES[0]);
  const [serviceDate, setServiceDate] = useState(
    upcomingDates[0]?.isoDate || ''
  );
  const [timeSlot, setTimeSlot] = useState(SERVICE_TIME_SLOTS[0]);
  const [serviceAddress, setServiceAddress] = useState('');
  const [issueDescription, setIssueDescription] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSubmittingRef = useRef(false);
  const draftBookingIdRef = useRef(generateBookingId());

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleSubmit = async () => {
    if (isSubmittingRef.current || submitting) {
      return;
    }

    const errors = {
      customerName: validateFullName(customerName),
      phoneNumber: validatePhone(phoneNumber),
      serviceDate: validateFutureOrTodayDate(serviceDate),
      serviceAddress: validateRequiredText(
        serviceAddress,
        'Service address',
        6
      ),
      issueDescription: validateRequiredText(
        issueDescription,
        'Problem description',
        4
      ),
    };

    if (Object.values(errors).some(Boolean)) {
      setFieldErrors(errors);
      setSubmitError('Please fix the highlighted booking fields.');
      return;
    }

    setFieldErrors({});
    setSubmitError('');
    isSubmittingRef.current = true;
    setSubmitting(true);

    try {
      const createdBooking = await createServiceBooking({
        bookingId: draftBookingIdRef.current,
        customerName,
        phoneNumber,
        serviceType,
        serviceDate,
        timeSlot,
        serviceAddress,
        issueDescription,
      });

      navigation.replace('ServiceConfirmation', { booking: createdBooking });
    } catch (error) {
      setSubmitError(getFriendlyAuthError(error));
    } finally {
      isSubmittingRef.current = false;
      setSubmitting(false);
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
          disabled={submitting}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>Book Purifier Service</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('MyServices')}
          style={styles.iconBtn}
          disabled={submitting}
        >
          <Ionicons name="list-outline" size={21} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + 12 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {submitError ? (
          <View style={styles.errorBanner}>
            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
            <Text style={styles.errorBannerText}>{submitError}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <Ionicons
              name="construct-outline"
              size={20}
              color={COLORS.primary}
            />
            <Text style={styles.sectionTitle}>Customer & Service Details</Text>
          </View>

          <FormInput
            label="Customer Name"
            value={customerName}
            onChangeText={(text) => {
              setCustomerName(text);
              clearFieldError('customerName');
            }}
            placeholder="Your full name"
            iconName="person-outline"
            autoCapitalize="words"
            error={fieldErrors.customerName}
          />

          <FormInput
            label="Mobile Number"
            value={phoneNumber}
            onChangeText={(text) => {
              setPhoneNumber(text);
              clearFieldError('phoneNumber');
            }}
            placeholder="10-digit mobile number"
            iconName="call-outline"
            keyboardType="phone-pad"
            error={fieldErrors.phoneNumber}
          />

          {/* Service Type Picker */}
          <Text style={styles.fieldLabel}>Service Type</Text>
          <View style={styles.chipGroup}>
            {SERVICE_TYPES.map((typeOption) => {
              const selected = serviceType === typeOption;
              return (
                <TouchableOpacity
                  key={typeOption}
                  onPress={() => setServiceType(typeOption)}
                  activeOpacity={0.82}
                  style={[
                    styles.typeChip,
                    selected ? styles.chipSelected : styles.chipIdle,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipTextSelected,
                    ]}
                  >
                    {typeOption}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Preferred Service Date (Quick non-past picker + manual date check) */}
          <Text style={styles.fieldLabel}>
            Preferred Service Date (Today or Upcoming)
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dateRow}
          >
            {upcomingDates.map((d) => {
              const selected = serviceDate.trim() === d.isoDate;
              return (
                <TouchableOpacity
                  key={d.isoDate}
                  onPress={() => {
                    setServiceDate(d.isoDate);
                    clearFieldError('serviceDate');
                  }}
                  style={[
                    styles.dateCard,
                    selected ? styles.dateCardSelected : styles.dateCardIdle,
                  ]}
                >
                  <Text
                    style={[
                      styles.dateDayLabel,
                      selected && styles.dateTextSelected,
                    ]}
                  >
                    {d.dayLabel}
                  </Text>
                  <Text
                    style={[
                      styles.dateShortLabel,
                      selected && styles.dateTextSelected,
                    ]}
                  >
                    {d.shortDate}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <FormInput
            label="Selected Date (YYYY-MM-DD)"
            value={serviceDate}
            onChangeText={(text) => {
              setServiceDate(text);
              clearFieldError('serviceDate');
            }}
            placeholder="YYYY-MM-DD"
            iconName="calendar-outline"
            autoCapitalize="none"
            error={fieldErrors.serviceDate}
          />

          {/* Preferred Time Slot */}
          <Text style={styles.fieldLabel}>Preferred Time Slot</Text>
          <View style={styles.slotGrid}>
            {SERVICE_TIME_SLOTS.map((slot) => {
              const selected = timeSlot === slot;
              return (
                <TouchableOpacity
                  key={slot}
                  onPress={() => setTimeSlot(slot)}
                  activeOpacity={0.82}
                  style={[
                    styles.slotChip,
                    selected ? styles.chipSelected : styles.chipIdle,
                  ]}
                >
                  <Text
                    style={[
                      styles.slotText,
                      selected && styles.chipTextSelected,
                    ]}
                  >
                    {slot}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <FormInput
            label="Service Address"
            value={serviceAddress}
            onChangeText={(text) => {
              setServiceAddress(text);
              clearFieldError('serviceAddress');
            }}
            placeholder="House/Flat No., Street, Area, City, PIN"
            iconName="location-outline"
            error={fieldErrors.serviceAddress}
          />

          <FormInput
            label="Problem Description"
            value={issueDescription}
            onChangeText={(text) => {
              setIssueDescription(text);
              clearFieldError('issueDescription');
            }}
            placeholder="Describe your purifier issue or installation request..."
            iconName="chatbox-ellipses-outline"
            returnKeyType="done"
            error={fieldErrors.issueDescription}
          />

          <PrimaryButton
            title={submitting ? 'Submitting Booking...' : 'Submit Booking'}
            iconName="checkmark-circle-outline"
            loading={submitting}
            disabled={submitting}
            onPress={handleSubmit}
          />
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    padding: SPACING.sm + 4,
    marginBottom: SPACING.md,
  },
  errorBannerText: {
    flex: 1,
    color: COLORS.error,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 8,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    ...SHADOWS.card,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: SPACING.md,
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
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
    color: COLORS.textSecondary,
  },
  chipTextSelected: {
    color: COLORS.white,
  },
  dateRow: {
    gap: 8,
    paddingBottom: SPACING.sm + 4,
  },
  dateCard: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    alignItems: 'center',
    minWidth: 78,
  },
  dateCardSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dateCardIdle: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  dateDayLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  dateShortLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  dateTextSelected: {
    color: COLORS.white,
  },
  slotGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: SPACING.md,
  },
  slotChip: {
    width: '48.5%',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: RADIUS.sm + 2,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  slotText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
});
