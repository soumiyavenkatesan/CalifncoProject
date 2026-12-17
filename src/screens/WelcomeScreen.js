import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import FeatureCard from '../components/FeatureCard';
import PrimaryButton from '../components/PrimaryButton';
import { COLORS } from '../constants/colors';
import { ROLE_DESCRIPTIONS } from '../constants/roles';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';

const HIGHLIGHTS = [
  {
    id: 'filtration',
    iconName: 'water-outline',
    title: 'RO + UV + Mineral Protection',
    description:
      'Explore certified domestic and commercial purifiers built for pure, great-tasting drinking water.',
  },
  {
    id: 'genuine',
    iconName: 'shield-checkmark-outline',
    title: 'Genuine Filters & Warranty',
    description:
      'Shop authentic replacement cartridges, track deliveries, and manage service schedules.',
  },
  {
    id: 'roles',
    iconName: 'people-outline',
    title: 'Customer, Dealer & Admin Portals',
    description:
      'One unified platform connecting buyers, regional dealers, and store administrators.',
  },
];

export default function WelcomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, SPACING.md) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Hero Banner */}
        <LinearGradient
          colors={[COLORS.primaryDark, COLORS.primary, COLORS.accent]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.hero,
            { paddingTop: Math.max(insets.top, SPACING.md) + SPACING.md },
          ]}
        >
          <View style={styles.badge}>
            <Ionicons name="sparkles-outline" size={14} color={COLORS.white} />
            <Text style={styles.badgeText}>SMART WATER PURIFICATION</Text>
          </View>

          <View style={styles.logoCircle}>
            <Ionicons name="water" size={40} color={COLORS.primary} />
          </View>

          <Text style={styles.brandName}>Califnco</Text>
          <Text style={styles.tagline}>Pure Water. Trusted Every Drop.</Text>
          <Text style={styles.heroSubtitle}>
            Shop high-efficiency RO & UV water purifiers, replacement filters,
            and dealer supplies right from your Android phone.
          </Text>
        </LinearGradient>

        {/* Main Content */}
        <View style={styles.body}>
          <Text style={styles.sectionTitle}>Why Choose Califnco</Text>

          {HIGHLIGHTS.map((item) => (
            <FeatureCard
              key={item.id}
              iconName={item.iconName}
              title={item.title}
              description={item.description}
            />
          ))}

          {/* Role Preview Strip */}
          <View style={styles.rolesBox}>
            <Text style={styles.rolesHeading}>Supported Account Roles</Text>
            <View style={styles.rolesRow}>
              {ROLE_DESCRIPTIONS.map((role) => (
                <View key={role.id} style={styles.rolePill}>
                  <Text style={styles.rolePillText}>{role.title}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Call-to-Action Buttons */}
          <View style={styles.actions}>
            <PrimaryButton
              title="Get Started"
              iconName="arrow-forward"
              onPress={() => navigation?.navigate('Register')}
            />
            <PrimaryButton
              title="Sign In"
              variant="secondary"
              style={styles.secondaryAction}
              onPress={() => navigation?.navigate('Login')}
            />
          </View>

          <Text style={styles.footerNote}>
            Califnco Water Purifier E-Commerce • Android Foundation v1.0
          </Text>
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
    backgroundColor: COLORS.background,
  },
  hero: {
    paddingBottom: SPACING.xl + 6,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    borderBottomLeftRadius: RADIUS.lg + 10,
    borderBottomRightRadius: RADIUS.lg + 10,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    marginBottom: SPACING.md,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
    marginLeft: 6,
  },
  logoCircle: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.md,
    ...SHADOWS.card,
  },
  brandName: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.white,
    letterSpacing: 0.6,
  },
  tagline: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primaryLight,
    marginTop: 4,
    marginBottom: SPACING.sm,
  },
  heroSubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.88)',
    textAlign: 'center',
    maxWidth: 320,
  },
  body: {
    flex: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  rolesBox: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.xs,
    marginBottom: SPACING.lg,
  },
  rolesHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginBottom: SPACING.sm,
  },
  rolesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rolePill: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  rolePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  actions: {
    marginTop: 'auto',
  },
  secondaryAction: {
    marginTop: SPACING.sm + 4,
  },
  footerNote: {
    marginTop: SPACING.md,
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textMuted,
  },
});
