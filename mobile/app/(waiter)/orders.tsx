import { View } from 'react-native';
import { Screen, Text, Card, Badge, Button } from '@/components';
import { spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useOrders, useRestaurant, useUpdateOrder } from '@/api/queries';
import { formatCurrency, relativeTime } from '@/lib/format';
import type { OrderStatus } from '@/api/types';

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: 'PREPARING',
  PREPARING: 'READY',
  READY: 'SERVED',
  SERVED: 'COMPLETED',
};

const TONE: Record<OrderStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'brand'> = {
  DRAFT: 'neutral',
  PLACED: 'brand',
  PREPARING: 'warning',
  READY: 'warning',
  SERVED: 'success',
  COMPLETED: 'success',
  CANCELLED: 'danger',
};

export default function WaiterOrders() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: orders } = useOrders(restaurantId ?? undefined);
  const update = useUpdateOrder();

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="h1" color="ink">Active orders</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        Tap to advance status
      </Text>

      <View style={{ gap: spacing.md }}>
        {orders?.map((o) => {
          const next = NEXT[o.status];
          return (
            <Card key={o.id} padded>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View>
                  <Text variant="bodyBold">{o.orderNumber}</Text>
                  <Text variant="caption" color="smoke">
                    Table {o.table?.name ?? '—'} · {o.items?.length ?? 0} items · {relativeTime(o.placedAt ?? null)}
                  </Text>
                </View>
                <Badge label={o.status} tone={TONE[o.status]} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md, alignItems: 'center' }}>
                <Text variant="price" color="terracotta">
                  {formatCurrency(o.total, restaurant?.currency)}
                </Text>
                {next && (
                  <Button
                    label={`Mark ${next.toLowerCase()}`}
                    size="sm"
                    onPress={() => update.mutate({ id: o.id, body: { status: next } })}
                    iconRight="arrow-forward"
                  />
                )}
              </View>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
