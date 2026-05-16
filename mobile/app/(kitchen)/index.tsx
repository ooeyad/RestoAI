import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen, Text, Card, Button, Badge } from '@/components';
import { colors, radius, spacing } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useOrders, useUpdateOrder } from '@/api/queries';
import { relativeTime } from '@/lib/format';
import type { Order, OrderStatus } from '@/api/types';

const STATUS_TONE: Partial<Record<OrderStatus, 'success' | 'warning' | 'danger' | 'neutral' | 'brand'>> = {
  PLACED: 'brand',
  PREPARING: 'warning',
};

const NEXT: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: 'PREPARING',
  PREPARING: 'READY',
};

const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  PLACED: 'Start cooking',
  PREPARING: 'Mark ready',
};

/**
 * Kitchen tickets — split into "Up next" (PLACED) and "Cooking" (PREPARING).
 * Big buttons because hands are messy.
 */
export default function KitchenTickets() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const { data: orders, refetch, isFetching } = useOrders(restaurantId ?? undefined);
  const update = useUpdateOrder();

  const placed = (orders ?? []).filter((o) => o.status === 'PLACED');
  const cooking = (orders ?? []).filter((o) => o.status === 'PREPARING');

  return (
    <Screen scroll padded edges={['top']} refreshing={isFetching} onRefresh={refetch}>
      <Text variant="h1" color="ink">Kitchen</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        {placed.length} new · {cooking.length} cooking
      </Text>

      {placed.length === 0 && cooking.length === 0 && (
        <Card padded>
          <View style={{ alignItems: 'center', padding: spacing.lg }}>
            <Ionicons name="checkmark-circle" size={42} color={colors.success} />
            <Text variant="bodyBold" style={{ marginTop: spacing.md }}>All caught up</Text>
            <Text variant="caption" color="smoke" align="center">No tickets in the queue.</Text>
          </View>
        </Card>
      )}

      {placed.length > 0 && (
        <View style={{ gap: spacing.md, marginBottom: spacing.xl }}>
          <Text variant="caption" color="terracotta" style={{ letterSpacing: 1.5 }}>
            UP NEXT
          </Text>
          {placed.map((o) => (
            <Ticket key={o.id} o={o} onAdvance={(id, status) => update.mutate({ id, body: { status } })} />
          ))}
        </View>
      )}

      {cooking.length > 0 && (
        <View style={{ gap: spacing.md }}>
          <Text variant="caption" color="saffron" style={{ letterSpacing: 1.5 }}>
            COOKING
          </Text>
          {cooking.map((o) => (
            <Ticket key={o.id} o={o} onAdvance={(id, status) => update.mutate({ id, body: { status } })} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function Ticket({ o, onAdvance }: { o: Order; onAdvance: (id: string, status: OrderStatus) => void }) {
  const next = NEXT[o.status];
  const tone = STATUS_TONE[o.status] ?? 'neutral';
  return (
    <Card padded>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View>
          <Text variant="h3">{o.orderNumber}</Text>
          <Text variant="caption" color="smoke" style={{ marginTop: 2 }}>
            Table {o.table?.name ?? '—'} · {relativeTime(o.placedAt ?? null)}
          </Text>
        </View>
        <Badge label={o.status} tone={tone} />
      </View>
      <View style={{ marginTop: spacing.md, gap: 6 }}>
        {o.items?.map((it) => (
          <View key={it.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: radius.pill,
                backgroundColor: colors.terracotta,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="small" color="ivory" style={{ fontWeight: '800' }}>
                ×{it.quantity}
              </Text>
            </View>
            <Text variant="body" color="ink" style={{ flex: 1 }}>
              {it.menuItem?.name ?? '?'}
            </Text>
          </View>
        ))}
      </View>
      {next && (
        <Pressable
          onPress={() => onAdvance(o.id, next)}
          style={({ pressed }) => ({
            marginTop: spacing.md,
            backgroundColor: o.status === 'PREPARING' ? colors.success : colors.terracotta,
            paddingVertical: spacing.md,
            borderRadius: radius.md,
            alignItems: 'center',
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Text variant="button" color="ivory">
            {NEXT_LABEL[o.status]} →
          </Text>
        </Pressable>
      )}
    </Card>
  );
}
