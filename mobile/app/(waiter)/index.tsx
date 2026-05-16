import { View } from 'react-native';
import { Screen, Text, Card, Badge, Button } from '@/components';
import { spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useOrders, useRestaurant, useUpdateOrder } from '@/api/queries';
import { formatCurrency, relativeTime } from '@/lib/format';

/**
 * Waiter "Ready" screen — only shows orders that the kitchen has marked READY,
 * so the waiter knows what to pick up and deliver.
 */
export default function WaiterReady() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: orders } = useOrders(restaurantId ?? undefined, 'READY');
  const update = useUpdateOrder();

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="h1" color="ink">Ready to serve</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        Tap "Mark served" once you've delivered to the table.
      </Text>

      <View style={{ gap: spacing.md }}>
        {orders?.length === 0 && (
          <Card padded>
            <Text variant="body" color="smoke" align="center">
              Nothing ready yet — kitchen will tag orders when food is up.
            </Text>
          </Card>
        )}
        {orders?.map((o) => (
          <Card key={o.id} padded>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View>
                <Text variant="h3">{o.orderNumber}</Text>
                <Text variant="caption" color="smoke" style={{ marginTop: 2 }}>
                  Table {o.table?.name ?? '—'} · {o.items?.length ?? 0} items · {relativeTime(o.placedAt ?? null)}
                </Text>
              </View>
              <Badge label="READY" tone="warning" />
            </View>
            <View style={{ marginTop: spacing.md, gap: 4 }}>
              {o.items?.map((it) => (
                <Text key={it.id} variant="caption" color="charcoal">
                  · {it.quantity}× {it.menuItem?.name ?? '?'}
                </Text>
              ))}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md }}>
              <Text variant="price" color="terracotta">
                {formatCurrency(o.total, restaurant?.currency)}
              </Text>
              <Button
                label="Mark served"
                size="sm"
                icon="checkmark"
                onPress={() => update.mutate({ id: o.id, body: { status: 'SERVED' } })}
              />
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
