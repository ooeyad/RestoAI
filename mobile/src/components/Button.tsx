import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, radius, spacing, shadows } from '@/theme';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
  haptic?: boolean;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading,
  disabled,
  fullWidth,
  style,
  haptic = true,
}: ButtonProps) {
  const handlePress = () => {
    if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress?.();
  };

  const palette = paletteFor(variant);
  const dim = sizeFor(size);

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderWidth: variant === 'secondary' ? 1.5 : 0,
          paddingVertical: dim.py,
          paddingHorizontal: dim.px,
          borderRadius: radius.lg,
          opacity: disabled ? 0.5 : pressed ? 0.92 : 1,
          width: fullWidth ? '100%' : undefined,
        },
        variant === 'primary' && shadows.sm,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} size="small" />
      ) : (
        <View style={styles.content}>
          {icon && <Ionicons name={icon} size={dim.icon} color={palette.fg} style={styles.iconLeft} />}
          <Text variant="button" style={{ color: palette.fg, fontSize: dim.font }}>
            {label}
          </Text>
          {iconRight && <Ionicons name={iconRight} size={dim.icon} color={palette.fg} style={styles.iconRight} />}
        </View>
      )}
    </Pressable>
  );
}

function paletteFor(v: Variant) {
  switch (v) {
    case 'primary':
      return { bg: colors.terracotta, fg: colors.ivory, border: colors.terracotta };
    case 'secondary':
      return { bg: colors.ivory, fg: colors.terracotta, border: colors.terracotta };
    case 'ghost':
      return { bg: 'transparent', fg: colors.ink, border: 'transparent' };
    case 'danger':
      return { bg: colors.terracottaDark, fg: colors.ivory, border: colors.terracottaDark };
  }
}

function sizeFor(s: Size) {
  switch (s) {
    case 'sm':
      return { py: 8, px: 14, font: 14, icon: 16 };
    case 'md':
      return { py: 12, px: 18, font: 16, icon: 18 };
    case 'lg':
      return { py: 16, px: 22, font: 17, icon: 20 };
  }
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  iconLeft: { marginRight: spacing.sm },
  iconRight: { marginLeft: spacing.sm },
});
