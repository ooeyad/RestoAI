import React from 'react';
import { StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { colors, radius, spacing } from '@/theme';

interface InputProps extends TextInputProps {
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  error?: string;
}

export function Input({ label, icon, error, style, ...rest }: InputProps) {
  return (
    <View style={styles.wrap}>
      {label && (
        <Text variant="caption" color="charcoal" style={styles.label}>
          {label}
        </Text>
      )}
      <View style={[styles.field, error && { borderColor: colors.danger }]}>
        {icon && <Ionicons name={icon} size={18} color={colors.smoke} style={styles.icon} />}
        <TextInput
          placeholderTextColor={colors.mist}
          style={[styles.input, style]}
          {...rest}
        />
      </View>
      {error && (
        <Text variant="small" color="danger" style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: { marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.ivory,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  icon: { marginRight: spacing.sm },
  input: { flex: 1, paddingVertical: 12, fontSize: 16, color: colors.ink },
  error: { marginTop: 4 },
});
