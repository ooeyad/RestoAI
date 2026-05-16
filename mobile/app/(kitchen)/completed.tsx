import { View } from 'react-native';
import { Screen, Text, Card } from '@/components';
import { spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useOrders } from '@/api/queries';
import { relativeTime } from '@/lib/format';

export default function KitchenCompleted() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: orders } = useOrders(restaurantId ?? undefined);
  const today = new Date().toDateString();
  const done = (orders ?? []).filter(
    (o) => (o.status === 'READY' || o.status === 'SERVED' || o.status === 'COMPLETED') &&
           new Date(o.createdAt ?? o.placedAt ?? '').toDateString() === today,
  );

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="h1" color="ink">Done today</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        {done.length} ticket{done.length === 1 ? '' : 's'} pushed through
      </Text>
      <View style={{ gap: spacing.sm }}>
        {done.map((o) => (
          <Card key={o.id} padded>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <View>
                <Text variant="bodyBold">{o.orderNumber}</Text>
                <Text variant="caption" color="smoke">
                  Table {o.table?.name ?? '—'} · {o.items?.length ?? 0} items
                </Text>
              </View>
              <Text variant="caption" color="smoke">{relativeTime(o.completedAt ?? o.placedAt ?? null)}</Text>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
