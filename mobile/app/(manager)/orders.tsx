import { View } from 'react-native';
import { Screen, Text, Card, Badge } from '@/components';
import { spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useOrders, useRestaurant } from '@/api/queries';
import { formatCurrency, relativeTime } from '@/lib/format';

export default function ManagerOrders() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: orders } = useOrders(restaurantId ?? undefined);

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="h1" color="ink">All orders</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        {orders?.length ?? 0} total
      </Text>

      <View style={{ gap: spacing.sm }}>
        {orders?.map((o) => (
          <Card key={o.id} padded>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View>
                <Text variant="bodyBold">{o.orderNumber}</Text>
                <Text variant="caption" color="smoke">
                  {relativeTime(o.placedAt ?? null)} · Table {o.table?.name ?? '—'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text variant="price" color="terracotta">{formatCurrency(o.total, restaurant?.currency)}</Text>
                <Badge label={o.status} tone="brand" />
              </View>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
