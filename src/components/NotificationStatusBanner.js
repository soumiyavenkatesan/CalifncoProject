import React from 'react';
import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS, SPACING } from '../constants/theme';

export default function NotificationStatusBanner({
  notificationState,
  onRetryEnable,
  compact = false,
}) {
  const status = notificationState?.status || 'idle';

  if (status === 'idle' || status === 'skipped') {
    return null;
  }

  const isEnabled = status === 'enabled';
  const isChecking = status === 'checking';
  const isDeniedBlocked =
    status === 'denied' && notificationState?.canAskAgain === false;
  const showRetryAction =
    status === 'denied' || status === 'error' || status === 'missing_project_id';

  let iconName = 'notifications-outline';
  let iconBg = COLORS.primaryLight;
  let iconColor = COLORS.primary;
  let badgeLabel = 'Setup Needed';
  let badgeBg = '#FEF3C7';
  let badgeColor = '#B45309';

  if (isChecking) {
    badgeLabel = 'Checking';
    badgeBg = COLORS.primaryLight;
    badgeColor = COLORS.primaryDark;
  } else if (isEnabled) {
    iconName = 'notifications';
    iconBg = '#DCFCE7';
    iconColor = '#15803D';
    badgeLabel = 'Active';
    badgeBg = '#DCFCE7';
    badgeColor = '#15803D';
  } else if (status === 'unsupported_device') {
    iconName = 'phone-portrait-outline';
    iconBg = '#F1F5F9';
    iconColor = COLORS.textSecondary;
    badgeLabel = 'Device Info';
    badgeBg = '#F1F5F9';
    badgeColor = COLORS.textSecondary;
  } else if (status === 'denied' || status === 'error') {
    iconName = 'notifications-off-outline';
    iconBg = '#FEF3C7';
    iconColor = '#B45309';
    badgeLabel = status === 'denied' ? 'Disabled' : 'Attention';
  }

  const handleActionPress = () => {
    if (isDeniedBlocked) {
      Linking.openSettings().catch(() => {});
      return;
    }
    if (onRetryEnable) {
      onRetryEnable();
    }
  };

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.topRow}>
        <View style={[styles.iconCircle, { backgroundColor: iconBg }]}>
          {isChecking ? (
            <ActivityIndicator size="small" color={COLORS.primary} />
          ) : (
            <Ionicons name={iconName} size={18} color={iconColor} />
          )}
        </View>

        <View style={styles.textGroup}>
          <View style={styles.titleRow}>
            <Text style={styles.title}>Push Notifications</Text>
            <View style={[styles.badge, { backgroundColor: badgeBg }]}>
              <Text style={[styles.badgeText, { color: badgeColor }]}>
                {badgeLabel}
              </Text>
            </View>
          </View>
          <Text style={styles.subtitle}>
            {notificationState?.message ||
              (isChecking
                ? 'Checking notification permissions for this device...'
                : 'Manage real-time push alerts.')}
          </Text>
        </View>
      </View>

      {showRetryAction ? (
        <TouchableOpacity
          onPress={handleActionPress}
          activeOpacity={0.85}
          style={styles.actionBtn}
          accessibilityRole="button"
          accessibilityLabel={
            isDeniedBlocked ? 'Open device settings' : 'Enable notifications'
          }
        >
          <Ionicons
            name={isDeniedBlocked ? 'settings-outline' : 'refresh-outline'}
            size={15}
            color={COLORS.primary}
          />
          <Text style={styles.actionText}>
            {isDeniedBlocked
              ? 'Open Device Settings'
              : status === 'denied'
              ? 'Enable Alerts'
              : 'Retry Alert Setup'}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.sm + 4,
    marginBottom: SPACING.sm + 2,
    ...SHADOWS.card,
  },
  cardCompact: {
    width: '100%',
    marginTop: SPACING.md,
    marginBottom: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  textGroup: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 3,
    fontSize: 12.5,
    lineHeight: 17,
    color: COLORS.textSecondary,
  },
  actionBtn: {
    marginTop: SPACING.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  actionText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
});
