import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING } from '../constants/theme';

export default function CategoryFilterBar({
  categories,
  selectedCategory,
  onSelectCategory,
}) {
  const options = ['All', ...categories.map((cat) => cat.name)];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollRow}
    >
      {options.map((categoryName) => {
        const active = selectedCategory === categoryName;
        return (
          <TouchableOpacity
            key={categoryName}
            onPress={() => onSelectCategory(categoryName)}
            activeOpacity={0.82}
            style={[styles.pill, active ? styles.pillActive : styles.pillIdle]}
          >
            <Text
              style={[
                styles.pillText,
                active ? styles.pillTextActive : styles.pillTextIdle,
              ]}
            >
              {categoryName}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollRow: {
    paddingVertical: SPACING.sm,
    gap: 8,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  pillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pillIdle: {
    backgroundColor: COLORS.surface,
    borderColor: COLORS.border,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pillTextActive: {
    color: COLORS.white,
  },
  pillTextIdle: {
    color: COLORS.textSecondary,
  },
});
