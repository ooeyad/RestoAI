import { useEffect } from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { Screen, Text } from '@/components';
import { colors, spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useRestaurants } from '@/api/queries';

/**
 * Default landing — go straight to the diner experience if a table is bound,
 * otherwise force-route through the locked setup screen.
 *
 * Staff access is hidden behind a long-press on the diner header.
 */
export default function Boot() {
  const { restaurantId, setRestaurantId, tableId } = useRoleStore();
  const { data: restaurants, isLoading } = useRestaurants();

  useEffect(() => {
    if (!restaurantId && restaurants?.[0]) {
      setRestaurantId(restaurants[0].id);
    }
  }, [restaurants, restaurantId, setRestaurantId]);

  if (!restaurantId) {
    if (isLoading) {
      return (
        <Screen>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md }}>
            <ActivityIndicator color={colors.terracotta} />
            <Text variant="caption" color="smoke">Connecting…</Text>
          </View>
        </Screen>
      );
    }
    // No backend yet — let setup handle it.
    return <Redirect href="/setup" />;
  }

  // Bind the device to a table first; this is the lock point.
  if (!tableId) return <Redirect href="/setup" />;

  return <Redirect href="/(diner)" />;
}
