import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Text, Card, Badge } from '@/components';
import { colors, spacing, radius } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useOrders, useRestaurant, useTables } from '@/api/queries';
import { formatCurrency } from '@/lib/format';

export default function ManagerDashboard() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: orders } = useOrders(restaurantId ?? undefined);
  const { data: tables } = useTables(restaurantId ?? undefined);

  const today = new Date().toDateString();
  const todayOrders = orders?.filter((o) => new Date(o.createdAt ?? o.placedAt ?? '').toDateString() === today) ?? [];
  const todayRevenue = todayOrders.reduce((s, o) => s + Number(o.total), 0);
  const occupied = tables?.filter((t) => t.status === 'OCCUPIED').length ?? 0;
  const totalTables = tables?.length ?? 0;
  const activeOrders = orders?.filter((o) => ['PLACED', 'PREPARING', 'READY', 'SERVED'].includes(o.status)).length ?? 0;

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="caption" color="smoke" style={{ letterSpacing: 1.5 }}>
        TODAY
      </Text>
      <Text variant="h1" color="ink">Dashboard</Text>

      <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg }}>
        <Kpi
          label="Revenue"
          value={formatCurrency(todayRevenue, restaurant?.currency)}
          icon="cash-outline"
          color={colors.terracotta}
        />
        <Kpi
          label="Orders"
          value={String(todayOrders.length)}
          icon="receipt-outline"
          color={colors.basil}
        />
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.md }}>
        <Kpi
          label="Active"
          value={String(activeOrders)}
          icon="flame-outline"
          color={colors.saffron}
        />
        <Kpi
          label="Occupied"
          value={`${occupied}/${totalTables}`}
          icon="grid-outline"
          color={colors.info}
        />
      </View>

      <Text variant="h2" style={{ marginTop: spacing.xl, marginBottom: spacing.md }}>
        Live orders
      </Text>
      <View style={{ gap: spacing.sm }}>
        {orders?.slice(0, 5).map((o) => (
          <Card key={o.id} padded>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View>
                <Text variant="bodyBold">{o.orderNumber}</Text>
                <Text variant="caption" color="smoke">
                  Table {o.table?.name ?? '—'} · {o.items?.length ?? 0} items
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text variant="price" color="terracotta">
                  {formatCurrency(o.total, restaurant?.currency)}
                </Text>
                <Badge label={o.status} tone="brand" />
              </View>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

function Kpi({ label, value, icon, color }: { label: string; value: string; icon: keyof typeof Ionicons.glyphMap; color: string }) {
  return (
    <Card padded style={{ flex: 1 }}>
      <View style={{ width: 36, height: 36, borderRadius: radius.md, backgroundColor: color + '22', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text variant="caption" color="smoke" style={{ marginTop: spacing.sm }}>{label}</Text>
      <Text variant="h2" color="ink" style={{ marginTop: 2 }}>{value}</Text>
    </Card>
  );
}
