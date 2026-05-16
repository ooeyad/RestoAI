import React, { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, ViewStyle, RefreshControl } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors, spacing } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
  background?: string;
  contentStyle?: ViewStyle;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['top', 'left', 'right'],
  background = colors.cream,
  contentStyle,
  refreshing,
  onRefresh,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const Wrapper = scroll ? ScrollView : View;
  const wrapperProps = scroll
    ? {
        contentContainerStyle: [
          padded && styles.padded,
          { paddingBottom: insets.bottom + spacing.xl },
          contentStyle,
        ],
        showsVerticalScrollIndicator: false,
        refreshControl:
          onRefresh !== undefined ? (
            <RefreshControl
              refreshing={!!refreshing}
              onRefresh={onRefresh}
              tintColor={colors.terracotta}
            />
          ) : undefined,
      }
    : {
        style: [styles.flex, padded && styles.padded, contentStyle],
      };

  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: background }]}>
      <StatusBar style="dark" />
      <Wrapper {...(wrapperProps as any)}>{children}</Wrapper>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  padded: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
});
