import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import FeatureCard from './FeatureCard';
import PrimaryButton from './PrimaryButton';
import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';
import { useAuth } from '../context/AuthContext';

function formatCreatedAt(createdAt) {
  if (!createdAt) {
    return 'Just now';
  }
  if (typeof createdAt.toDate === 'function') {
    return createdAt.toDate().toLocaleDateString();
  }
  if (createdAt instanceof Date) {
    return createdAt.toLocaleDateString();
  }
  return String(createdAt);
}

/**
 * Shared layout for Customer, Dealer, and Admin dashboards in Stage 2.
 * Displays the verified user's Firestore profile, role-specific modules, and Logout.
 */
export default function RoleDashboardLayout({
  roleLabel,
  roleIcon,
  subtitle,
  upcomingFeatures,
}) {
  const insets = useSafeAreaInsets();
  const { userProfile, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out of Califnco?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            await logout();
          } catch (error) {
            Alert.alert('Logout Failed', error.message || 'Please try again.');
            setLoggingOut(false);
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={[COLORS.primaryDark, COLORS.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.header,
            { paddingTop: Math.max(insets.top, SPACING.md) + SPACING.md },
          ]}
        >
          <View style={styles.headerTopRow}>
            <View style={styles.roleBadge}>
              <Ionicons name={roleIcon} size={15} color={COLORS.white} />
              <Text style={styles.roleBadgeText}>{roleLabel.toUpperCase()} PORTAL</Text>
            </View>
            <Ionicons name="water" size={24} color={COLORS.primaryLight} />
          </View>

          <Text style={styles.greeting}>
            Welcome, {userProfile?.fullName || 'Califnco User'}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </LinearGradient>

        <View style={styles.body}>
          {/* Verified Firestore Profile Card */}
          <View style={styles.profileCard}>
            <Text style={styles.cardHeading}>Verified Account Details</Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Role</Text>
              <View style={styles.verifiedRoleTag}>
                <Text style={styles.verifiedRoleText}>
                  {(userProfile?.role || '').toUpperCase()}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{userProfile?.email || '-'}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Phone</Text>
              <Text style={styles.infoValue}>{userProfile?.phone || '-'}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Member Since</Text>
              <Text style={styles.infoValue}>
                {formatCreatedAt(userProfile?.createdAt)}
              </Text>
            </View>

            <View style={[styles.infoRow, styles.lastInfoRow]}>
              <Text style={styles.infoLabel}>User ID</Text>
              <Text style={styles.uidValue} numberOfLines={1} ellipsizeMode="middle">
                {userProfile?.uid || '-'}
              </Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>
            {roleLabel} Modules (Coming in Stage 3)
          </Text>

          {upcomingFeatures.map((item) => (
            <FeatureCard
              key={item.id}
              iconName={item.iconName}
              title={item.title}
              description={item.description}
            />
          ))}

          <View style={styles.logoutWrapper}>
            <PrimaryButton
              title="Log Out"
              variant="secondary"
              iconName="log-out-outline"
              loading={loggingOut}
              onPress={handleLogout}
            />
          </View>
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
  scrollContent: {
    flexGrow: 1,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg + 6,
    borderBottomLeftRadius: RADIUS.lg + 6,
    borderBottomRightRadius: RADIUS.lg + 6,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  roleBadgeText: {
    color: COLORS.white,
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginLeft: 6,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.white,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  body: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
  },
  profileCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.lg,
    ...SHADOWS.card,
  },
  cardHeading: {
    fontSize: 15.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm + 4,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  lastInfoRow: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  infoValue: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textPrimary,
    maxWidth: '65%',
    textAlign: 'right',
  },
  uidValue: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    maxWidth: '62%',
    textAlign: 'right',
  },
  verifiedRoleTag: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  verifiedRoleText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  logoutWrapper: {
    marginTop: SPACING.md,
  },
});
