import { View } from 'react-native';
import { Screen, Text, Card, Badge } from '@/components';
import { spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useIngredients, useRestaurant } from '@/api/queries';
import { formatCurrency } from '@/lib/format';

export default function Inventory() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: ingredients } = useIngredients(restaurantId ?? undefined);

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="h1" color="ink">Inventory</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        {ingredients?.length ?? 0} ingredients tracked
      </Text>

      <View style={{ gap: spacing.sm }}>
        {ingredients?.map((ing) => {
          const stock = Number(ing.stockQuantity);
          const reorder = Number(ing.reorderLevel);
          const low = reorder > 0 && stock <= reorder;
          return (
            <Card key={ing.id} padded>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyBold">{ing.name}</Text>
                  <Text variant="caption" color="smoke">
                    {ing.vendor?.name ?? 'No vendor'} · {formatCurrency(ing.costPerUnit, restaurant?.currency)}/{ing.unit.toLowerCase()}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text variant="price" color={low ? 'danger' : 'ink'}>
                    {stock} {ing.unit.toLowerCase()}
                  </Text>
                  {low && <Badge label="LOW" tone="danger" />}
                </View>
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
