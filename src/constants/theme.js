import { Platform } from 'react-native';

// Shared spacing, border radius, and elevation tokens.
// Notice Platform.select: Android uses `elevation` for shadows while iOS uses `shadow*` props.

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const RADIUS = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
};

export const SHADOWS = {
  card: Platform.select({
    android: {
      elevation: 3,
    },
    ios: {
      shadowColor: '#0A2540',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
    },
    default: {},
  }),
};
