import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { Text } from './Text';
import { colors, radius, spacing, type ColorToken } from '@/theme';

interface BadgeProps {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'brand';
  size?: 'sm' | 'md';
  style?: ViewStyle;
}

const tones: Record<NonNullable<BadgeProps['tone']>, { bg: ColorToken; fg: ColorToken }> = {
  neutral: { bg: 'sand', fg: 'charcoal' },
  success: { bg: 'successSoft', fg: 'success' },
  warning: { bg: 'saffronSoft', fg: 'saffron' },
  danger: { bg: 'terracottaSoft', fg: 'terracottaDark' },
  info: { bg: 'sand', fg: 'info' },
  brand: { bg: 'terracottaSoft', fg: 'terracotta' },
};

export function Badge({ label, tone = 'neutral', size = 'sm', style }: BadgeProps) {
  const t = tones[tone];
  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor: colors[t.bg],
          paddingVertical: size === 'sm' ? 4 : 6,
          paddingHorizontal: size === 'sm' ? 10 : 12,
        },
        style,
      ]}
    >
      <Text variant="small" color={t.fg}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
});
