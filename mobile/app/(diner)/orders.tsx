import { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen, Text, Card, Badge, Button } from '@/components';
import { colors, spacing, radius, shadows } from '@/theme';
import { useRoleStore } from '@/store/role';
import { useOrders, useRestaurant, useUpdateOrder } from '@/api/queries';
import { useCartStore } from '@/store/cart';
import { formatCurrency, relativeTime } from '@/lib/format';

/**
 * Diner order tracking — and the smart session boundary.
 *
 * "Session" = everything between sitting down and walking out.
 * We detect the end of a session when the table's most-recent order is in a
 * terminal state (COMPLETED, SERVED, CANCELLED). At that point we offer a
 * "next guest" hand-off that wipes cart + chat without staff intervention.
 *
 * We avoid auto-resetting silently — the diner should always confirm,
 * because they may still want to see the receipt or place a follow-up order.
 */
export default function OrdersScreen() {
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const tableId = useRoleStore((s) => s.tableId);
  const tableName = useRoleStore((s) => s.tableName);
  const clearCart = useCartStore((s) => s.clear);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: orders } = useOrders(restaurantId ?? undefined);
  const updateOrder = useUpdateOrder();

  // Filter to this device's table only.
  const myOrders = (orders ?? []).filter((o) => o.tableId === tableId);
  const latest = myOrders[0];
  const inSession = !!latest && latest.status !== 'COMPLETED' && latest.status !== 'CANCELLED';
  // Show the hand-off banner once the waiter has delivered (SERVED) or after
  // any terminal state. Diners shouldn't have to wait for staff to "complete"
  // the order before they can free the table.
  const sessionDone =
    !!latest && (latest.status === 'SERVED' || latest.status === 'COMPLETED' || latest.status === 'CANCELLED');

  // Idle timer — once session is done, after 90s of no interaction, suggest a hand-off.
  const [showHandoff, setShowHandoff] = useState(false);
  useEffect(() => {
    if (!sessionDone) {
      setShowHandoff(false);
      return;
    }
    const t = setTimeout(() => setShowHandoff(true), 90_000);
    return () => clearTimeout(t);
  }, [sessionDone, latest?.id]);

  const startFresh = () => {
    // If the active order is still in SERVED state, mark it COMPLETED on the
    // way out — that closes the loop for staff dashboards too.
    if (latest && latest.status === 'SERVED') {
      updateOrder.mutate({ id: latest.id, body: { status: 'COMPLETED' } });
    }
    clearCart();
    setShowHandoff(false);
    // The iPad stays bound to this table.
  };

  if (showHandoff) {
    return <HandoffScreen tableName={tableName} onStart={startFresh} />;
  }

  return (
    <Screen scroll padded edges={['top']}>
      <Text variant="h1" color="ink">Your orders</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        Live updates · Table {tableName ?? '—'}
      </Text>

      {sessionDone && (
        <Card padded style={styles.doneCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={styles.doneBubble}>
              <Ionicons name="checkmark" size={22} color={colors.ivory} />
            </View>
            <View style={{ flex: 1, marginLeft: spacing.md }}>
              <Text variant="bodyBold" color="ink">All done — thanks!</Text>
              <Text variant="caption" color="smoke">
                Hope you enjoyed it. Tap below when you're leaving so we can welcome the next guest.
              </Text>
            </View>
          </View>
          <Button
            label="Hand off to next guest"
            icon="exit-outline"
            fullWidth
            style={{ marginTop: spacing.md }}
            onPress={startFresh}
          />
        </Card>
      )}

      {myOrders.length === 0 && (
        <Card padded>
          <Text variant="body" color="smoke" align="center">
            No orders yet. Browse the menu to start.
          </Text>
        </Card>
      )}

      <View style={{ gap: spacing.md }}>
        {myOrders.map((o) => (
          <Card key={o.id} padded>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View>
                <Text variant="bodyBold">{o.orderNumber}</Text>
                <Text variant="caption" color="smoke">
                  {o.items?.length ?? 0} items · {relativeTime(o.placedAt ?? null)}
                </Text>
              </View>
              <Badge label={o.status} tone={statusTone(o.status)} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.md }}>
              <StatusFlow status={o.status} />
              <Text variant="price" color="terracotta">
                {formatCurrency(o.total, restaurant?.currency)}
              </Text>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

function StatusFlow({ status }: { status: string }) {
  const order: Record<string, number> = {
    PLACED: 0,
    PREPARING: 1,
    READY: 2,
    SERVED: 3,
    COMPLETED: 4,
  };
  const idx = order[status] ?? 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {['🧾', '🔥', '✅', '🍽️'].map((emoji, i) => (
        <Text key={i} style={{ fontSize: 16, opacity: i <= idx ? 1 : 0.3 }}>{emoji}</Text>
      ))}
    </View>
  );
}

function statusTone(s: string): 'neutral' | 'success' | 'warning' | 'danger' | 'brand' {
  switch (s) {
    case 'COMPLETED':
    case 'SERVED':
      return 'success';
    case 'PREPARING':
    case 'READY':
      return 'warning';
    case 'CANCELLED':
      return 'danger';
    case 'PLACED':
      return 'brand';
    default:
      return 'neutral';
  }
}

function HandoffScreen({ tableName, onStart }: { tableName: string | null; onStart: () => void }) {
  return (
    <LinearGradient
      colors={['#FBF6EE', '#F4D6CD', '#FCE3C0']}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl }}
    >
      <View
        style={{
          width: 96,
          height: 96,
          borderRadius: 48,
          backgroundColor: colors.terracotta,
          alignItems: 'center',
          justifyContent: 'center',
          ...shadows.lg,
        }}
      >
        <Ionicons name="restaurant" size={42} color={colors.ivory} />
      </View>
      <Text variant="caption" color="terracotta" style={{ letterSpacing: 2, marginTop: spacing.xl }}>
        TABLE {tableName?.toUpperCase() ?? ''}
      </Text>
      <Text variant="display" color="ink" align="center" style={{ marginTop: spacing.md }}>
        Welcome.
      </Text>
      <Text variant="body" color="charcoal" align="center" style={{ marginTop: spacing.sm, paddingHorizontal: spacing.lg }}>
        Tap to start your order.
      </Text>
      <Pressable onPress={onStart} style={{ marginTop: spacing.xxl }}>
        <View style={{ backgroundColor: colors.terracotta, paddingHorizontal: spacing.xxxl, paddingVertical: spacing.lg, borderRadius: radius.pill, ...shadows.md }}>
          <Text variant="button" color="ivory">Start ordering →</Text>
        </View>
      </Pressable>
    </LinearGradient>
  );
}

const styles = {
  doneCard: { backgroundColor: colors.successSoft, marginBottom: spacing.lg, borderColor: colors.success, borderWidth: 1 },
  doneBubble: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.success,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
