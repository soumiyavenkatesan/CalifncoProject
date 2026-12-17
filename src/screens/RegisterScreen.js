import React, { useState } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import FormInput from '../components/FormInput';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { USER_ROLES } from '../constants/roles';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';
import {
  validateEmail,
  validateFullName,
  validatePassword,
  validatePhone,
} from '../utils/validation';

const PUBLIC_ROLE_OPTIONS = [
  {
    id: USER_ROLES.CUSTOMER,
    label: 'Customer',
    icon: 'cart-outline',
    hint: 'Buy purifiers & filters',
  },
  {
    id: USER_ROLES.DEALER,
    label: 'Dealer',
    icon: 'storefront-outline',
    hint: 'Manage dealer stock & orders',
  },
];

export default function RegisterScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState(USER_ROLES.CUSTOMER);

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const clearFieldError = (field) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleRegister = async () => {
    const errors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      phone: validatePhone(phone),
      password: validatePassword(password),
      confirmPassword:
        confirmPassword !== password ? 'Passwords do not match.' : '',
    };

    const hasErrors = Object.values(errors).some(Boolean);
    if (hasErrors) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitError('');
    setSubmitting(true);

    try {
      await register({ fullName, email, phone, password, role });
      // Navigation happens automatically when AuthContext stores the verified profile.
    } catch (error) {
      setSubmitError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[COLORS.primaryDark, COLORS.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top, SPACING.md) + SPACING.sm },
          ]}
        >
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={20} color={COLORS.white} />
            <Text style={styles.backText}>Back</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>
            Register as a Califnco Customer or Dealer to get started.
          </Text>
        </LinearGradient>

        <View style={styles.formCard}>
          {submitError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={COLORS.error} />
              <Text style={styles.errorBannerText}>{submitError}</Text>
            </View>
          ) : null}

          <Text style={styles.roleSectionLabel}>Select Account Role</Text>
          <View style={styles.roleGrid}>
            {PUBLIC_ROLE_OPTIONS.map((option) => {
              const selected = role === option.id;
              return (
                <TouchableOpacity
                  key={option.id}
                  onPress={() => setRole(option.id)}
                  activeOpacity={0.82}
                  style={[
                    styles.roleOption,
                    selected ? styles.roleOptionSelected : styles.roleOptionIdle,
                  ]}
                >
                  <Ionicons
                    name={option.icon}
                    size={22}
                    color={selected ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text
                    style={[
                      styles.roleTitle,
                      selected && styles.roleTitleSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                  <Text style={styles.roleHint}>{option.hint}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.securityNote}>
            <Ionicons
              name="shield-checkmark-outline"
              size={15}
              color={COLORS.primary}
            />
            <Text style={styles.securityNoteText}>
              Admin accounts cannot be created via public sign-up for security.
            </Text>
          </View>

          <FormInput
            label="Full Name"
            value={fullName}
            onChangeText={(text) => {
              setFullName(text);
              clearFieldError('fullName');
            }}
            placeholder="e.g., Priya Sharma"
            iconName="person-outline"
            autoCapitalize="words"
            autoComplete="name"
            error={fieldErrors.fullName}
          />

          <FormInput
            label="Email Address"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              clearFieldError('email');
            }}
            placeholder="you@example.com"
            iconName="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            error={fieldErrors.email}
          />

          <FormInput
            label="Phone Number"
            value={phone}
            onChangeText={(text) => {
              setPhone(text);
              clearFieldError('phone');
            }}
            placeholder="e.g., 9876543210"
            iconName="call-outline"
            keyboardType="phone-pad"
            autoComplete="tel"
            error={fieldErrors.phone}
          />

          <FormInput
            label="Password"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              clearFieldError('password');
            }}
            placeholder="Minimum 6 characters"
            iconName="lock-closed-outline"
            secureTextEntry
            autoCapitalize="none"
            error={fieldErrors.password}
          />

          <FormInput
            label="Confirm Password"
            value={confirmPassword}
            onChangeText={(text) => {
              setConfirmPassword(text);
              clearFieldError('confirmPassword');
            }}
            placeholder="Re-enter your password"
            iconName="checkmark-done-outline"
            secureTextEntry
            autoCapitalize="none"
            returnKeyType="done"
            error={fieldErrors.confirmPassword}
          />

          <PrimaryButton
            title={`Register as ${role === USER_ROLES.DEALER ? 'Dealer' : 'Customer'}`}
            iconName="person-add-outline"
            loading={submitting}
            onPress={handleRegister}
          />

          <View style={styles.switchRow}>
            <Text style={styles.switchPrompt}>Already have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.switchAction}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
    borderBottomLeftRadius: RADIUS.lg + 8,
    borderBottomRightRadius: RADIUS.lg + 8,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: SPACING.md,
    paddingVertical: 4,
  },
  backText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    color: COLORS.white,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  formCard: {
    marginHorizontal: SPACING.lg,
    marginTop: -18,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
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
  roleSectionLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  roleGrid: {
    flexDirection: 'row',
    gap: SPACING.sm + 2,
    marginBottom: SPACING.sm,
  },
  roleOption: {
    flex: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.sm + 4,
    borderWidth: 1.5,
    alignItems: 'center',
  },
  roleOptionSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
  },
  roleOptionIdle: {
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  roleTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 6,
  },
  roleTitleSelected: {
    color: COLORS.primaryDark,
  },
  roleHint: {
    fontSize: 11.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 2,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0F9FF',
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: 8,
    marginBottom: SPACING.md,
  },
  securityNoteText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.primaryDark,
    marginLeft: 6,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
  },
  switchPrompt: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  switchAction: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
