import { View, ScrollView, Pressable } from 'react-native';
import { Screen, Text, Card, Button } from '@/components';
import { colors, spacing, radius } from '@/theme';
import { useCartStore } from '@/store/cart';
import { useRoleStore } from '@/store/role';
import { useCreateOrder, useRestaurant, useTables } from '@/api/queries';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatCurrency } from '@/lib/format';
import { useState } from 'react';

export default function CartScreen() {
  const router = useRouter();
  const cart = useCartStore();
  const restaurantId = useRoleStore((s) => s.restaurantId);
  const deviceTableId = useRoleStore((s) => s.tableId);
  const deviceTableName = useRoleStore((s) => s.tableName);
  const { data: restaurant } = useRestaurant(restaurantId ?? undefined);
  const { data: tables } = useTables(restaurantId ?? undefined);
  const createOrder = useCreateOrder();
  const [selectedTableId, setSelectedTableId] = useState<string | null>(deviceTableId);

  const subtotal = cart.subtotal();
  const taxRate = Number(restaurant?.taxRate ?? 0);
  const serviceRate = Number(restaurant?.serviceFee ?? 0);
  const tax = (subtotal * taxRate) / 100;
  const service = (subtotal * serviceRate) / 100;
  const total = subtotal + tax + service;

  const placeOrder = () => {
    if (!restaurantId || cart.lines.length === 0) return;
    createOrder.mutate(
      {
        restaurantId,
        type: 'DINE_IN',
        tableId: selectedTableId,
        items: cart.lines.map((l) => ({
          menuItemId: l.menuItem.id,
          quantity: l.quantity,
          notes: l.notes,
        })),
      },
      {
        onSuccess: (order) => {
          cart.clear();
          router.replace({ pathname: '/(diner)/orders' });
        },
      },
    );
  };

  if (cart.lines.length === 0) {
    return (
      <Screen padded edges={['top']}>
        <Text variant="h1" color="ink">Cart</Text>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="bag-handle-outline" size={64} color={colors.mist} />
          <Text variant="h3" color="charcoal" style={{ marginTop: spacing.lg }}>
            Your cart is empty
          </Text>
          <Text variant="body" color="smoke" align="center" style={{ marginTop: spacing.sm }}>
            Browse the menu and tap{'\n'}an item to add it.
          </Text>
          <Button
            label="Browse menu"
            icon="restaurant"
            style={{ marginTop: spacing.xl }}
            onPress={() => router.push('/(diner)/menu')}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded edges={['top']}>
      <Text variant="h1" color="ink">Your order</Text>
      <Text variant="caption" color="smoke" style={{ marginBottom: spacing.lg }}>
        {cart.count()} item{cart.count() === 1 ? '' : 's'}
      </Text>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.xxl }}>
        <View style={{ gap: spacing.sm }}>
          {cart.lines.map((line) => (
            <Card key={line.menuItem.id} padded>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyBold">{line.menuItem.name}</Text>
                  <Text variant="caption" color="smoke">
                    {formatCurrency(line.menuItem.price, restaurant?.currency)} each
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <Pressable
                    onPress={() => cart.updateQty(line.menuItem.id, line.quantity - 1)}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: radius.pill,
                      backgroundColor: colors.sand,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="remove" size={18} color={colors.charcoal} />
                  </Pressable>
                  <Text variant="bodyBold" style={{ minWidth: 20, textAlign: 'center' }}>
                    {line.quantity}
                  </Text>
                  <Pressable
                    onPress={() => cart.updateQty(line.menuItem.id, line.quantity + 1)}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: radius.pill,
                      backgroundColor: colors.terracotta,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="add" size={18} color={colors.ivory} />
                  </Pressable>
                </View>
              </View>
            </Card>
          ))}
        </View>

        {/* Table picker */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.md }}>
          <Text variant="h3">
            {deviceTableId ? `Table ${deviceTableName ?? ''}` : 'Choose a table'}
          </Text>
          {deviceTableId && (
            <Text variant="caption" color="terracotta" onPress={() => setSelectedTableId(null)}>
              Change
            </Text>
          )}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {tables
            ?.filter((t) => t.isActive && (t.status === 'AVAILABLE' || t.id === selectedTableId))
            .map((t) => (
              <Pressable
                key={t.id}
                onPress={() => setSelectedTableId(t.id === selectedTableId ? null : t.id)}
                style={{
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.md,
                  borderRadius: radius.md,
                  backgroundColor: selectedTableId === t.id ? colors.terracotta : colors.ivory,
                  borderWidth: 1,
                  borderColor: selectedTableId === t.id ? colors.terracotta : colors.border,
                  marginRight: spacing.sm,
                }}
              >
                <Text variant="bodyBold" color={selectedTableId === t.id ? 'ivory' : 'ink'}>
                  {t.name}
                </Text>
                <Text variant="small" color={selectedTableId === t.id ? 'ivory' : 'smoke'}>
                  Seats {t.capacity}
                </Text>
              </Pressable>
            ))}
        </ScrollView>

        {/* Summary */}
        <Card padded style={{ marginTop: spacing.xl }}>
          <Row label="Subtotal" value={formatCurrency(subtotal, restaurant?.currency)} />
          <Row label={`Tax (${taxRate}%)`} value={formatCurrency(tax, restaurant?.currency)} />
          <Row label={`Service (${serviceRate}%)`} value={formatCurrency(service, restaurant?.currency)} />
          <View style={{ height: 1, backgroundColor: colors.divider, marginVertical: spacing.md }} />
          <Row label="Total" value={formatCurrency(total, restaurant?.currency)} bold />
        </Card>
      </ScrollView>

      <Button
        label={`Place order — ${formatCurrency(total, restaurant?.currency)}`}
        size="lg"
        fullWidth
        loading={createOrder.isPending}
        onPress={placeOrder}
        iconRight="arrow-forward"
      />
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Text variant={bold ? 'bodyBold' : 'body'} color={bold ? 'ink' : 'charcoal'}>
        {label}
      </Text>
      <Text variant={bold ? 'price' : 'body'} color={bold ? 'terracotta' : 'ink'}>
        {value}
      </Text>
    </View>
  );
}
