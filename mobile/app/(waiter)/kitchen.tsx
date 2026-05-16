import { View } from 'react-native';
import { Screen, Text, Card } from '@/components';
import { spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useOrders } from '@/api/queries';

export default function KitchenView() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: orders } = useOrders(restaurantId ?? undefined);
  const active = orders?.filter((o) => o.status === 'PLACED' || o.status === 'PREPARING') ?? [];

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="h1" color="ink">Kitchen</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        {active.length} ticket{active.length === 1 ? '' : 's'} cooking
      </Text>

      <View style={{ gap: spacing.md }}>
        {active.map((o) => (
          <Card key={o.id} padded>
            <Text variant="bodyBold">{o.orderNumber} · Table {o.table?.name ?? '—'}</Text>
            <View style={{ marginTop: spacing.sm, gap: 4 }}>
              {o.items?.map((it) => (
                <View key={it.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="body">
                    {it.quantity}× {it.menuItem?.name ?? '?'}
                  </Text>
                  <Text variant="caption" color="smoke">{it.status}</Text>
                </View>
              ))}
            </View>
          </Card>
        ))}
        {active.length === 0 && (
          <Text variant="body" color="smoke" align="center" style={{ marginTop: spacing.xxxl }}>
            All caught up. Take a breath.
          </Text>
        )}
      </View>
    </Screen>
  );
}
